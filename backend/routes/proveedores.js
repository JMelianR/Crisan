const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authMiddleware } = require('../middleware/auth');

const prisma = new PrismaClient();

// GET all active suppliers
router.get('/', authMiddleware, async (req, res) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' }
    });
    res.json(suppliers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST create supplier
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { 
      rut, name, paymentMethod, paymentTerm, 
      responsible, taxType, industry, comment,
      esCostoDefault, tipoGastoDefault, subcategoriaSugerida
    } = req.body;
    
    const newSupplier = await prisma.supplier.create({
      data: {
        rut,
        name,
        paymentMethod,
        paymentTerm,
        responsible,
        taxType,
        industry,
        comment,
        esCostoDefault: Boolean(esCostoDefault),
        tipoGastoDefault,
        subcategoriaSugerida
      }
    });
    res.json(newSupplier);
  } catch (err) {
    if (err.code === 'P2002') { // Unique constraint
      return res.status(400).json({ error: 'RUT ya registrado' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE (soft delete) supplier
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await prisma.supplier.update({
      where: { id: parseInt(req.params.id) },
      data: { isActive: false }
    });
    res.json({ msg: 'Supplier deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
