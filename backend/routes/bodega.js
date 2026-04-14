const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authMiddleware } = require('../middleware/auth');

const prisma = new PrismaClient();

// GET all products
router.get('/products', authMiddleware, async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: { supplier: true }
    });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Server Error' });
  }
});

// POST new product
router.post('/products', authMiddleware, async (req, res) => {
  try {
    let { code, name, stock, minStock, location, unitCost, measureUnit, supplierId } = req.body;
    
    // Auto-generate SKU if not provided
    if (!code || code.trim() === '') {
      const latestProduct = await prisma.product.findFirst({
        where: { code: { startsWith: 'SKU-' } },
        orderBy: { code: 'desc' },
      });
      
      let nextNumber = 1;
      if (latestProduct && latestProduct.code) {
        const match = latestProduct.code.match(/SKU-(\d+)/);
        if (match) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      }
      code = `SKU-${nextNumber.toString().padStart(4, '0')}`;
    }

    const newProduct = await prisma.product.create({
      data: {
        code,
        name,
        stock: parseInt(stock) || 0,
        minStock: parseInt(minStock) || 5,
        location,
        unitCost: parseFloat(unitCost) || 0.0,
        measureUnit: measureUnit || 'UNIDAD',
        supplierId: supplierId ? parseInt(supplierId) : null
      }
    });
    res.json(newProduct);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server Error' });
  }
});

// DELETE (soft delete) product
router.delete('/products/:id', authMiddleware, async (req, res) => {
  try {
    await prisma.product.update({
      where: { id: parseInt(req.params.id) },
      data: { isActive: false }
    });
    res.json({ msg: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server Error' });
  }
});

// PUT update product
router.put('/products/:id', authMiddleware, async (req, res) => {
  try {
    const { code, name, stock, minStock, location, unitCost, measureUnit, supplierId } = req.body;
    const updated = await prisma.product.update({
      where: { id: parseInt(req.params.id) },
      data: {
        code,
        name,
        stock: parseInt(stock) || 0,
        minStock: parseInt(minStock) || 5,
        location,
        unitCost: parseFloat(unitCost) || 0,
        measureUnit: measureUnit || 'UNIDAD',
        supplierId: supplierId ? parseInt(supplierId) : null
      },
      include: { supplier: true }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET all inventory movements
router.get('/inventory', authMiddleware, async (req, res) => {
  try {
    const movements = await prisma.inventoryMovement.findMany({
      include: { 
        product: true,
        supplier: true,
        user: { select: { id: true, username: true } }
      },
      orderBy: { date: 'desc' },
      take: 100
    });
    res.json(movements);
  } catch (err) {
    res.status(500).json({ error: 'Server Error' });
  }
});

// DELETE inventory movement (reverts stock)
router.delete('/inventory/:id', authMiddleware, async (req, res) => {
  try {
    await prisma.$transaction(async (tx) => {
      const movement = await tx.inventoryMovement.findUnique({
        where: { id: parseInt(req.params.id) }
      });
      if (!movement) throw new Error('Movimiento no encontrado');

      // Revert stock: ENTRADA → subtract, SALIDA → add back
      const revertQty = movement.type === 'ENTRADA' ? -movement.quantity : movement.quantity;
      await tx.product.update({
        where: { id: movement.productId },
        data: { stock: { increment: revertQty } }
      });

      await tx.inventoryMovement.delete({ where: { id: movement.id } });
    });
    res.json({ msg: 'Movimiento eliminado y stock revertido' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Server Error' });
  }
});

// POST inventory movement
router.post('/inventory', authMiddleware, async (req, res) => {
  try {
    const { 
      productId, type, quantity, reason, 
      documentType, documentNumber, documentAmount,
      costCenter, unitArea, supplierId, date
    } = req.body;
    
    const qty = parseInt(quantity);
    if (!['ENTRADA', 'SALIDA'].includes(type) || qty <= 0) {
      return res.status(400).json({ error: 'Invalid data' });
    }

    const result = await prisma.$transaction(async (prisma) => {
      const product = await prisma.product.findUnique({ where: { id: parseInt(productId) } });
      if (!product) throw new Error('Product not found');
      
      if (type === 'SALIDA' && product.stock < qty) {
        throw new Error('Stock insuficiente');
      }

      const newStock = type === 'ENTRADA' ? product.stock + qty : product.stock - qty;

      await prisma.product.update({
        where: { id: product.id },
        data: { stock: newStock }
      });

      const movement = await prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          type,
          quantity: qty,
          reason,
          documentType,
          documentNumber,
          documentAmount: documentAmount ? parseFloat(documentAmount) : null,
          costCenter,
          unitArea,
          supplierId: supplierId ? parseInt(supplierId) : null,
          userId: req.user.id,
          date: date ? new Date(date) : new Date()
        },
        include: { product: true, supplier: true }
      });
      return movement;
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Server Error' });
  }
});

// POST scan DTE from USB Scanner
router.post('/scan-dte', authMiddleware, async (req, res) => {
  try {
    const { rawString } = req.body;
    if (!rawString || !rawString.includes('<TED')) {
      return res.status(400).json({ error: 'Formato de factura inválido' });
    }

    // Extract basic properties using Regex (Fastest approach for scanner strings)
    const extract = (tag) => {
      const regex = new RegExp(`<${tag}>(.*?)</${tag}>`, 'i');
      const match = rawString.match(regex);
      return match ? match[1].trim() : null;
    };

    const re = extract('RE'); // RUT Emisor
    const rr = extract('RR'); // RUT Receptor (Company)
    const td = extract('TD'); // Tipo Documento (33 = Factura, 34 = Exenta, etc)
    const f = extract('F');   // Folio
    const mnt = extract('MNT'); // Monto Total
    const fe = extract('FE'); // Fecha de Emision (YYYY-MM-DD)

    // Translate Document Type
    let documentType = 'Documento';
    if (td === '33') documentType = 'Factura';
    else if (td === '34') documentType = 'Factura Exenta';
    else if (td === '39') documentType = 'Boleta';
    else if (td === '41') documentType = 'Boleta Exenta';
    else if (td === '52') documentType = 'Guía de Despacho';
    else if (td === '56') documentType = 'Nota de Débito';
    else if (td === '61') documentType = 'Nota de Crédito';

    let supplierId = null;
    if (re) {
      // Find supplier by RUT
      const supplier = await prisma.supplier.findUnique({
        where: { rut: re }
      });
      if (supplier) {
        supplierId = supplier.id;
      }
    }

    // Placeholder for SimpleAPI lookup
    // To fetch full details: `axios.get('https://api.simpleapi.cl/...', { headers: { 'Authorization': 'Bearer YOUR_KEY' }})`

    res.json({
      success: true,
      data: {
        documentType,
        documentNumber: f || '',
        documentAmount: mnt ? parseFloat(mnt) : '',
        documentDate: fe || '', // added date
        supplierId,
        rawRut: re,
        tipoDTE: td
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error procesando código escaneado' });
  }
});

module.exports = router;
