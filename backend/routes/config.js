const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const prisma = new PrismaClient();

// GET all config entities
router.get('/entities', authMiddleware, async (req, res) => {
  try {
    const entities = await prisma.configEntity.findMany({
      include: { _count: { select: { data: true } } }
    });
    res.json(entities);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// POST new config entity
router.post('/entities', [authMiddleware, adminMiddleware], async (req, res) => {
  try {
    const { key, name, description } = req.body;
    const entity = await prisma.configEntity.create({
      data: { key, name, description }
    });
    res.json(entity);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// GET configuration data by entityId
router.get('/data/:entityId', authMiddleware, async (req, res) => {
  try {
    const data = await prisma.configData.findMany({
      where: { entityId: parseInt(req.params.entityId) }
    });
    res.json(data);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// POST new config data
router.post('/data', [authMiddleware, adminMiddleware], async (req, res) => {
  try {
    const { entityId, value, label, metadata } = req.body;
    const dataItem = await prisma.configData.create({
      data: { 
        entityId: parseInt(entityId), 
        value, 
        label, 
        metadata: metadata ? JSON.stringify(metadata) : null 
      }
    });
    res.json(dataItem);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// PUT update config data
router.put('/data/:id', [authMiddleware, adminMiddleware], async (req, res) => {
  try {
    const { value, label, metadata, isActive } = req.body;
    const dataItem = await prisma.configData.update({
      where: { id: parseInt(req.params.id) },
      data: {
        value,
        label,
        metadata: metadata ? JSON.stringify(metadata) : undefined,
        isActive
      }
    });
    res.json(dataItem);
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

// DELETE config data
router.delete('/data/:id', [authMiddleware, adminMiddleware], async (req, res) => {
  try {
    await prisma.configData.delete({
      where: { id: parseInt(req.params.id) }
    });
    res.json({ msg: 'Deleted' });
  } catch (err) {
    res.status(500).send('Server Error');
  }
});

module.exports = router;
