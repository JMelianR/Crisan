const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const configRoutes = require('./routes/config');
const bodegaRoutes = require('./routes/bodega');
const proveedoresRoutes = require('./routes/proveedores');

const app = express();

app.use(cors());
app.use(express.json());

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/config', configRoutes);
app.use('/api/bodega', bodegaRoutes);
app.use('/api/proveedores', proveedoresRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
