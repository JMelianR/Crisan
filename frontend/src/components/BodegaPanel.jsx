import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { PackageSearch, ArrowRightLeft, Plus, Trash2, ArrowDownToLine, ArrowUpFromLine, DownloadCloud, ScanBarcode, BarChart3, AlertTriangle, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

const BodegaPanel = () => {
  const [activeTab, setActiveTab] = useState('resumen');
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modals & Forms & Filters
  const [showProductModal, setShowProductModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [movToDelete, setMovToDelete] = useState(null);
  const [showEditProductModal, setShowEditProductModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [editSupplierSearch, setEditSupplierSearch] = useState('');
  const [showEditSupplierDropdown, setShowEditSupplierDropdown] = useState(false);
  
  const [searchProduct, setSearchProduct] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formData, setFormData] = useState({});
  const [movData, setMovData] = useState({ 
    type: 'ENTRADA', quantity: 1, reason: '',
    documentType: '', documentNumber: '', documentAmount: '', 
    costCenter: '', unitArea: '', supplierId: '', date: new Date().toISOString().split('T')[0]
  });

  const handleScanSubmit = async (e) => {
    e.preventDefault();
    if(!scanInput) return;
    try {
      const toastId = toast.loading('Analizando timbre digital DTE...');
      const res = await axios.post('http://localhost:3000/api/bodega/scan-dte', { rawString: scanInput }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.dismiss(toastId);
      if(res.data.success) {
         toast.success('¡DTE Procesado y mapeado!');
         setShowScanModal(false);
         setScanInput('');
         // Pre-fill the Movement Data and open Movement Modal
         setMovData({
           ...movData,
           type: 'ENTRADA',
           documentType: res.data.data.documentType || 'Factura',
           documentNumber: res.data.data.documentNumber || '',
           documentAmount: res.data.data.documentAmount || '',
           date: res.data.data.documentDate || new Date().toISOString().split('T')[0],
           supplierId: res.data.data.supplierId || ''
         });
         setShowMovementModal(true);
      }
    } catch(err) {
      toast.dismiss();
      toast.error('Factura irreconocible o formato DTE inválido');
      setScanInput(''); // clear to try again
    }
  };

  const fetchApis = async () => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      const [resProd, resMov, resSup] = await Promise.all([
        axios.get('http://localhost:3000/api/bodega/products', { headers }),
        axios.get('http://localhost:3000/api/bodega/inventory', { headers }),
        axios.get('http://localhost:3000/api/proveedores', { headers })
      ]);
      setProducts(resProd.data);
      setMovements(resMov.data);
      setSuppliers(resSup.data);
    } catch (err) {
      toast.error('Error cargando la base de datos de bodega.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApis();
  }, []);

  const filteredMovements = movements.filter(m => {
    if(!startDate && !endDate) return true;
    const mDate = new Date(m.date);
    let valid = true;
    if(startDate) valid = valid && (mDate >= new Date(startDate + "T00:00:00"));
    if(endDate) valid = valid && (mDate <= new Date(endDate + "T23:59:59"));
    return valid;
  });

  const filteredProducts = products.filter(p => 
    !searchProduct || 
    (p.name && p.name.toLowerCase().includes(searchProduct.toLowerCase())) ||
    (p.code && p.code.toLowerCase().includes(searchProduct.toLowerCase()))
  );

  const handleExportProducts = () => {
    if (filteredProducts.length === 0) {
      toast.error('No hay productos para exportar.');
      return;
    }
    const dataToExport = filteredProducts.map(p => ({
      'SKU': p.code,
      'Nombre': p.name,
      'Stock Actual': p.stock,
      'Stock Mínimo': p.minStock,
      'U. Medida': p.measureUnit,
      'Costo Neto Unitario ($)': p.unitCost,
      'Costo Total con IVA ($)': Math.round(p.unitCost * 1.19),
      'Proveedor': p.supplier ? p.supplier.name : '-',
      'RUT Proveedor': p.supplier ? p.supplier.rut : '-',
      'Ubicación': p.location || '-',
      'Estado Stock': p.stock <= p.minStock ? 'CRÍTICO' : 'OK'
    }));
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Catálogo Productos');
    XLSX.writeFile(workbook, `Catalogo_Productos_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`);
    toast.success('Catálogo Excel descargado correctamente');
  };

  const handleExportExcel = () => {
    if (filteredMovements.length === 0) {
      toast.error('No hay movimientos para exportar.');
      return;
    }

    const dataToExport = filteredMovements.map(m => ({
      'ID Mov.': m.id,
      'Fecha': new Date(m.date).toLocaleDateString(),
      'Hora': new Date(m.date).toLocaleTimeString(),
      'Operación': m.type,
      'Producto (SKU)': m.product ? m.product.code : '-',
      'Nombre Producto': m.product ? m.product.name : '-',
      'Cantidad': m.quantity,
      'U. Medida': m.product ? m.product.measureUnit : '-',
      'Tipo Doc.': m.documentType || 'Mov. Interno',
      'Nro Doc.': m.documentNumber || '-',
      'Monto Neto ($)': m.documentAmount ? Math.round(m.documentAmount / 1.19) : 0,
      'Monto Total ($)': m.documentAmount || 0,
      'Proveedor': m.supplier ? m.supplier.name : '-',
      'RUT Proveedor': m.supplier ? m.supplier.rut : '-',
      'Giro': m.supplier ? m.supplier.industry : '-',
      'Centro Costo': m.costCenter || '-',
      'Área': m.unitArea || '-',
      'Usuario Resp.': m.user ? m.user.username.toUpperCase() : 'SISTEMA',
      'Comentario/Razón': m.reason || '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'KardexMovimientos');
    XLSX.writeFile(workbook, `Kardex_Bodega_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`);
    toast.success('Kardex Excel descargado correctamente');
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3000/api/bodega/products', formData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Producto creado');
      setShowProductModal(false);
      setFormData({});
      fetchApis();
    } catch (err) {
      toast.error('Error al crear producto');
    }
  };

  const handleDeleteProduct = async (id) => {
    if(!window.confirm('¿Seguro que deseas eliminar este producto?')) return;
    try {
      await axios.delete(`http://localhost:3000/api/bodega/products/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Producto eliminado');
      fetchApis();
    } catch (err) {
      toast.error('Error al eliminar');
    }
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`http://localhost:3000/api/bodega/products/${editProduct.id}`, editProduct, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Producto actualizado correctamente');
      setShowEditProductModal(false);
      setEditProduct(null);
      setEditSupplierSearch('');
      fetchApis();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al actualizar producto');
    }
  };

  const handleCreateMovement = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3000/api/bodega/inventory', movData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Movimiento registrado con éxito');
      setShowMovementModal(false);
      setMovData({ type: 'ENTRADA', quantity: 1, reason: '', documentType: '', documentNumber: '', documentAmount: '', costCenter: '', unitArea: '', supplierId: '', date: new Date().toISOString().split('T')[0] });
      fetchApis();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al procesar movimiento');
    }
  };

  const handleDeleteMovement = async () => {
    if (!movToDelete) return;
    try {
      await axios.delete(`http://localhost:3000/api/bodega/inventory/${movToDelete.id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Movimiento eliminado y stock revertido correctamente');
      setShowDeleteModal(false);
      setMovToDelete(null);
      fetchApis();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al eliminar movimiento');
    }
  };

  const topMovers = useMemo(() => {
    const counts = {};
    movements.forEach(m => {
       counts[m.productId] = (counts[m.productId] || 0) + m.quantity;
    });
    return products.map(p => ({ ...p, totalMoved: counts[p.id] || 0 }))
           .sort((a,b) => b.totalMoved - a.totalMoved)
           .slice(0, 5);
  }, [products, movements]);

  const criticalStockList = useMemo(() => {
    return products.filter(p => p.stock <= p.minStock).sort((a,b) => a.stock - b.stock);
  }, [products]);

  return (
    <div className="flex flex-col h-full space-y-6">
      {/* Tabs */}
      <div className="flex space-x-2 border-b border-slate-700 pb-2">
        <button 
          onClick={() => setActiveTab('resumen')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-t-lg transition-colors border-b-2 font-medium ${activeTab === 'resumen' ? 'border-purple-500 text-purple-400 bg-purple-900/10' : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <BarChart3 size={18} />
          <span>Resumen</span>
        </button>
        <button 
          onClick={() => setActiveTab('productos')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-t-lg transition-colors border-b-2 font-medium ${activeTab === 'productos' ? 'border-blue-500 text-blue-400 bg-blue-900/10' : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <PackageSearch size={18} />
          <span>Productos</span>
        </button>
        <button 
          onClick={() => setActiveTab('inventarios')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-t-lg transition-colors border-b-2 font-medium ${activeTab === 'inventarios' ? 'border-teal-500 text-teal-400 bg-teal-900/10' : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <ArrowRightLeft size={18} />
          <span>Movimientos</span>
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex justify-center items-center text-slate-500">Cargando...</div>
      ) : (
        <div className="flex-1 relative">
          
          {/* TAB 0: RESUMEN */}
          {activeTab === 'resumen' && (
            <div className="space-y-6 h-full flex flex-col">
               <h3 className="text-xl font-medium text-white mb-2">Dashboard de Bodega</h3>
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
                 
                 {/* Top Movers */}
                 <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 shadow-lg flex flex-col">
                   <div className="flex items-center space-x-2 mb-4">
                     <BarChart3 className="text-blue-400" size={20}/>
                     <h4 className="text-lg font-medium text-slate-200">Productos con Más Movimiento</h4>
                   </div>
                   <div className="flex-1 overflow-y-auto pr-2">
                     {topMovers.length === 0 ? <p className="text-slate-500 text-sm">No hay movimientos registrados.</p> : (
                       <ul className="space-y-3">
                         {topMovers.map((p, i) => (
                           <li key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors">
                             <div className="flex items-center space-x-3">
                               <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-xs text-slate-400 font-bold">{i+1}</div>
                               <div>
                                 <p className="text-sm font-medium text-slate-200">{p.name}</p>
                                 <p className="text-xs text-slate-500 font-mono">{p.code}</p>
                               </div>
                             </div>
                             <div className="text-right">
                               <p className="text-sm font-bold text-blue-400">Total: {p.totalMoved} <span className="text-xs text-slate-500 font-normal">{p.measureUnit}</span></p>
                             </div>
                           </li>
                         ))}
                       </ul>
                     )}
                   </div>
                 </div>

                 {/* Critical Stock */}
                 <div className="bg-slate-900 border border-red-500/20 rounded-xl p-5 shadow-lg flex flex-col relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                     <AlertTriangle size={150} className="text-red-500"/>
                   </div>
                   <div className="flex items-center space-x-2 mb-4 relative z-10">
                     <AlertTriangle className="text-red-400" size={20}/>
                     <h4 className="text-lg font-medium text-slate-200">Stock Crítico o Agotado</h4>
                   </div>
                   <div className="flex-1 overflow-y-auto pr-2 relative z-10">
                     {criticalStockList.length === 0 ? <p className="text-emerald-400 text-sm">¡Excelente! Ningún producto está bajo su stock mínimo.</p> : (
                       <ul className="space-y-3">
                         {criticalStockList.map((p) => (
                           <li key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-red-950/20 border border-red-900/30 hover:bg-red-900/20 transition-colors">
                             <div>
                               <p className="text-sm font-medium text-red-200">{p.name}</p>
                               <p className="text-xs text-slate-400 font-mono">SKU: {p.code}</p>
                             </div>
                             <div className="text-right">
                               <p className="text-sm font-bold text-red-400">{p.stock} <span className="text-xs text-slate-500 font-normal">/ Mínimo {p.minStock} {p.measureUnit}</span></p>
                             </div>
                           </li>
                         ))}
                       </ul>
                     )}
                   </div>
                 </div>

               </div>
            </div>
          )}

          {/* TAB 1: PRODUCTOS */}
          {activeTab === 'productos' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-medium text-white">Catálogo de Productos ({filteredProducts.length})</h3>
                <div className="flex items-center space-x-3">
                  <div className="relative w-72 hidden sm:block">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <PackageSearch size={16} className="text-slate-500" />
                    </div>
                    <input 
                      type="text" 
                      placeholder="Buscar por Nombre o SKU..." 
                      value={searchProduct}
                      onChange={e => setSearchProduct(e.target.value)}
                      className="pl-9 pr-4 py-2 border border-slate-700 bg-slate-900 rounded-lg text-sm text-white w-full focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button 
                    onClick={handleExportProducts}
                    className="flex items-center space-x-2 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 hover:bg-emerald-600/30 px-4 py-2 rounded-lg transition-colors text-sm font-medium"
                  >
                    <DownloadCloud size={16} />
                    <span className="hidden sm:inline">Exportar Excel</span>
                  </button>
                  <button 
                    onClick={() => setShowProductModal(true)}
                    className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg transition-colors shadow-lg shadow-blue-900/20"
                  >
                    <Plus size={18} />
                    <span>Nuevo Producto</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/50 backdrop-blur-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700 text-slate-300">
                      <th className="p-4 rounded-tl-xl font-medium">SKU</th>
                      <th className="p-4 font-medium">Nombre</th>
                      <th className="p-4 font-medium">Proveedor Principal</th>
                      <th className="p-4 font-medium text-center">Stock</th>
                      <th className="p-4 font-medium text-center">Mínimo</th>
                      <th className="p-4 font-medium">Costo Neto / U. Medida</th>
                      <th className="p-4 font-medium text-right rounded-tr-xl">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredProducts.length === 0 ? (
                      <tr><td colSpan="7" className="p-8 text-center text-slate-500">No se encontraron productos.</td></tr>
                    ) : filteredProducts.map(p => (
                      <tr key={p.id} className="hover:bg-slate-800/50 transition-colors group">
                        <td className="p-4 text-slate-400 font-mono text-sm">{p.code}</td>
                        <td className="p-4 text-slate-200 font-medium">{p.name}</td>
                        <td className="p-4">
                          {p.supplier ? (
                            <div>
                              <div className="text-sm text-slate-200 font-medium">{p.supplier.name}</div>
                              <div className="text-xs text-slate-500 font-mono">{p.supplier.rut}</div>
                            </div>
                          ) : <span className="text-slate-600 text-xs">Sin proveedor</span>}
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${p.stock <= p.minStock ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                            {p.stock}
                          </span>
                        </td>
                        <td className="p-4 text-center text-slate-400 text-sm">{p.minStock}</td>
                        <td className="p-4 text-slate-400 text-sm">${p.unitCost.toLocaleString()} <span className="text-slate-600 text-xs">/ {p.measureUnit}</span></td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => { setEditProduct({...p, supplierId: p.supplierId || ''}); setEditSupplierSearch(p.supplier?.name || ''); setShowEditProductModal(true); }}
                              title="Editar producto"
                              className="text-slate-500 hover:text-blue-400 transition-colors p-2 rounded-lg hover:bg-slate-800"
                            >
                              <Pencil size={16} />
                            </button>
                            <button onClick={() => handleDeleteProduct(p.id)} className="text-slate-500 hover:text-red-400 transition-colors p-2 rounded-lg hover:bg-slate-800">
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: INVENTARIOS (MOVIMIENTOS) */}
          {activeTab === 'inventarios' && (
            <div className="space-y-4 h-full flex flex-col">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-lg font-medium text-white">Registro Detallado de Movimientos</h3>
                
                <div className="flex items-center space-x-4">
                  {/* Filtros de Fecha */}
                  <div className="flex items-center space-x-2 bg-slate-900 border border-slate-700 p-1.5 rounded-lg text-sm">
                    <span className="text-slate-400 px-2">Desde:</span>
                    <input 
                      type="date" 
                      value={startDate} 
                      onChange={e => setStartDate(e.target.value)} 
                      className="bg-slate-950 text-white border border-slate-800 rounded px-2 py-1 outline-none focus:border-blue-500"
                    />
                    <span className="text-slate-400 px-2">Hasta:</span>
                    <input 
                      type="date" 
                      value={endDate} 
                      onChange={e => setEndDate(e.target.value)} 
                      className="bg-slate-950 text-white border border-slate-800 rounded px-2 py-1 outline-none focus:border-blue-500"
                    />
                    {(startDate || endDate) && (
                      <button onClick={() => {setStartDate(''); setEndDate('');}} className="text-slate-400 hover:text-red-400 px-2 transition-colors">
                        X
                      </button>
                    )}
                  </div>

                  <div className="flex space-x-3">
                    <button onClick={handleExportExcel} className="flex items-center space-x-2 bg-indigo-600/20 text-indigo-400 border border-indigo-600/30 hover:bg-indigo-600/30 px-3 py-2 rounded-lg transition-colors text-sm font-medium">
                      <DownloadCloud size={16} />
                      <span className="hidden xl:inline">Exportar Excel</span>
                    </button>
                    
                    <button onClick={() => setShowScanModal(true)} className="flex items-center space-x-2 bg-purple-600/20 text-purple-400 border border-purple-600/30 hover:bg-purple-600/30 px-3 py-2 rounded-lg transition-colors text-sm font-medium">
                      <ScanBarcode size={16} />
                      <span className="hidden xl:inline">Escanear Factura</span>
                    </button>
                    
                    <button onClick={() => { setMovData({...movData, type: 'ENTRADA'}); setShowMovementModal(true); }} className="flex items-center space-x-2 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 hover:bg-emerald-600/30 px-3 py-2 rounded-lg transition-colors text-sm font-medium">
                      <ArrowDownToLine size={16} />
                      <span className="hidden xl:inline">Registrar Entrada</span>
                    </button>
                    <button onClick={() => { setMovData({...movData, type: 'SALIDA'}); setShowMovementModal(true); }} className="flex items-center space-x-2 bg-orange-600/20 text-orange-400 border border-orange-600/30 hover:bg-orange-600/30 px-3 py-2 rounded-lg transition-colors text-sm font-medium">
                      <ArrowUpFromLine size={16} />
                      <span className="hidden xl:inline">Registrar Salida</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900/50 backdrop-blur-sm flex-1">
                <table className="w-full text-left border-collapse min-w-max">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700 text-slate-300 text-xs uppercase tracking-wider">
                      <th className="p-3 font-medium">Fecha / Usuario</th>
                      <th className="p-3 font-medium">Documento</th>
                      <th className="p-3 font-medium">Proveedor</th>
                      <th className="p-3 font-medium">Clasificación Proveedor</th>
                      <th className="p-3 font-medium">Concepto Interno</th>
                      <th className="p-3 font-medium">Detalle (Cant / U.M / Prod)</th>
                      <th className="p-3 font-medium text-right bg-slate-800/50">Monto Neto</th>
                      <th className="p-3 text-right font-medium">Monto Total</th>
                      <th className="p-3 text-center font-medium"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-sm text-slate-300">
                    {filteredMovements.length === 0 ? (
                      <tr><td colSpan="7" className="p-8 text-center text-slate-500">No hay movimientos registrados en este rango.</td></tr>
                    ) : filteredMovements.map(m => (
                      <tr key={m.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 whitespace-nowrap text-slate-400">
                          {new Date(m.date).toLocaleDateString()}
                          <div className="text-xs">{new Date(m.date).toLocaleTimeString()}</div>
                          <div className="text-xs text-blue-400 mt-1 flex items-center gap-1 font-medium"><span className="opacity-50">👤</span> {m.user ? m.user.username.toUpperCase() : 'SISTEMA'}</div>
                        </td>
                        <td className="p-3">
                          {m.type === 'ENTRADA' ? (
                            <span className="inline-flex text-[10px] items-center px-1.5 py-0.5 rounded uppercase font-bold text-emerald-400 bg-emerald-400/10 mb-1">Entrada</span>
                          ) : (
                            <span className="inline-flex text-[10px] items-center px-1.5 py-0.5 rounded uppercase font-bold text-orange-400 bg-orange-400/10 mb-1">Salida</span>
                          )}
                          <br />
                          {m.documentType ? `${m.documentType} N° ${m.documentNumber || 'S/N'}` : 'Movimiento Interno'}
                        </td>
                        <td className="p-3">
                          {m.supplier ? (
                            <>
                              <div className="font-medium text-slate-200">{m.supplier.name}</div>
                              <div className="text-xs text-slate-500">{m.supplier.rut}</div>
                            </>
                          ) : <span className="text-slate-600">-</span>}
                        </td>
                        <td className="p-3 text-xs text-slate-400">
                          {m.supplier ? (
                            <div className="flex flex-col gap-1">
                              <span><strong className="text-slate-500">Giro:</strong> {m.supplier.industry || '-'} / {m.supplier.subcategoriaSugerida || '-'}</span>
                              <span><strong className="text-slate-500">Gasto:</strong> {m.supplier.tipoGastoDefault || '-'} {m.supplier.esCostoDefault ? '(Costo)' : ''}</span>
                              <span><strong className="text-slate-500">Impte:</strong> {m.supplier.taxType || '-'}</span>
                            </div>
                          ) : '-'}
                        </td>
                        <td className="p-3 text-xs text-slate-400">
                          <div className="flex flex-col gap-1">
                            <span><strong className="text-slate-500">C.Costo:</strong> {m.costCenter || '-'}</span>
                            <span><strong className="text-slate-500">Área:</strong> {m.unitArea || '-'}</span>
                            <span><strong className="text-slate-500">Desc:</strong> {m.reason || '-'}</span>
                          </div>
                        </td>
                        <td className="p-3 font-medium">
                          {m.type === 'ENTRADA' ? '+' : '-'}{m.quantity} {m.product?.measureUnit || 'UN'} de <span className="text-blue-400">{m.product?.name}</span>
                        </td>
                        <td className="p-3 text-right font-mono text-slate-400 bg-slate-800/10">
                           {m.documentAmount ? `$${Math.round(m.documentAmount / 1.19).toLocaleString()}` : '-'}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-slate-200">
                           {m.documentAmount ? `$${m.documentAmount.toLocaleString()}` : '-'}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => { setMovToDelete(m); setShowDeleteModal(true); }}
                            title="Eliminar movimiento"
                            className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}

      {/* PRODUCT CREATION MODAL */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-xl font-semibold text-white">Nuevo Producto</h3>
              <button onClick={() => setShowProductModal(false)} className="text-slate-400 hover:text-white">x</button>
            </div>
            <form onSubmit={handleCreateProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Código (SKU) <span className="text-slate-600 text-xs">- Opcional</span></label>
                  <input type="text" value={formData.code || ''} placeholder="Auto-generado si queda vacío" onChange={e => setFormData({...formData, code: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white placeholder-slate-600" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Nombre</label>
                  <input type="text" required value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Stock Inicial</label>
                  <input type="number" value={formData.stock || 0} onChange={e => setFormData({...formData, stock: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Stock Mínimo</label>
                  <input type="number" required value={formData.minStock || 5} onChange={e => setFormData({...formData, minStock: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Costo Neto Unitario ($)</label>
                  <input type="number" step="0.01" value={formData.unitCost || 0} onChange={e => setFormData({...formData, unitCost: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Unidad Medida</label>
                  <select value={formData.measureUnit || 'UNIDAD'} onChange={e => setFormData({...formData, measureUnit: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white appearance-none">
                    <option value="UNIDAD">Unidad</option>
                    <option value="KG">Kilogramos</option>
                    <option value="LITROS">Litros</option>
                    <option value="METROS">Metros</option>
                    <option value="CAJA">Caja</option>
                  </select>
                </div>
              </div>
                <div className="pt-2 relative">
                  <label className="block text-sm text-slate-400 mb-1">Proveedor Principal <span className="text-slate-600 text-xs">- Opcional</span></label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Buscar proveedor por nombre o RUT..."
                      value={supplierSearch}
                      onChange={e => { setSupplierSearch(e.target.value); setShowSupplierDropdown(true); if(!e.target.value) setFormData({...formData, supplierId: ''}); }}
                      onFocus={() => setShowSupplierDropdown(true)}
                      onBlur={() => setTimeout(() => setShowSupplierDropdown(false), 150)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none pr-8"
                    />
                    {formData.supplierId && (
                      <button type="button" onClick={() => { setFormData({...formData, supplierId: ''}); setSupplierSearch(''); }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-red-400 text-xs px-1">
                        ✕
                      </button>
                    )}
                  </div>
                  {showSupplierDropdown && (
                    <div className="absolute z-50 mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-52 overflow-y-auto">
                      <div
                        onMouseDown={() => { setFormData({...formData, supplierId: ''}); setSupplierSearch(''); setShowSupplierDropdown(false); }}
                        className="px-4 py-2.5 text-slate-500 text-sm hover:bg-slate-800 cursor-pointer italic"
                      >
                        Sin proveedor asignado
                      </div>
                      {suppliers
                        .filter(s => !supplierSearch || s.name.toLowerCase().includes(supplierSearch.toLowerCase()) || s.rut.includes(supplierSearch))
                        .map(s => (
                          <div
                            key={s.id}
                            onMouseDown={() => { setFormData({...formData, supplierId: s.id}); setSupplierSearch(s.name); setShowSupplierDropdown(false); }}
                            className={`px-4 py-2.5 cursor-pointer hover:bg-slate-800 transition-colors ${formData.supplierId === s.id ? 'bg-blue-900/20 border-l-2 border-blue-500' : ''}`}
                          >
                            <div className="text-sm text-slate-200 font-medium">{s.name}</div>
                            <div className="text-xs text-slate-500 font-mono">{s.rut}</div>
                          </div>
                        ))
                      }
                      {suppliers.filter(s => !supplierSearch || s.name.toLowerCase().includes(supplierSearch.toLowerCase()) || s.rut.includes(supplierSearch)).length === 0 && (
                        <div className="px-4 py-3 text-slate-500 text-sm">No se encontraron proveedores.</div>
                      )}
                    </div>
                  )}
                </div>
                <div className="pt-4 flex justify-end space-x-3">
                <button type="button" onClick={() => setShowProductModal(false)} className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors">Cancelar</button>
                <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-medium transition-colors">Crear</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVENTORY MOVEMENT MODAL */}
      {showMovementModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className={`h-2 w-full ${movData.type === 'ENTRADA' ? 'bg-emerald-500' : 'bg-orange-500'}`}></div>
            <div className="p-6">
              <h3 className="text-xl font-semibold text-white mb-6">
                Registrar Movimiento: {movData.type}
              </h3>

              {/* Lector Inteligente integrado en Entrada */}
              {movData.type === 'ENTRADA' && (
                <div className="mb-6 p-4 bg-purple-900/10 border border-purple-500/30 rounded-xl">
                  <div className="flex items-center space-x-2 mb-2 text-purple-300 font-medium text-sm">
                    <ScanBarcode size={18} />
                    <span>Autocompletar con Factura DTE (Opcional)</span>
                  </div>
                  <div className="flex space-x-2">
                    <input 
                      type="text" 
                      value={scanInput}
                      onChange={e => setScanInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleScanSubmit(e)}
                      placeholder="Haz clic aquí, apunta la pistola al código de la factura y dispara..."
                      className="flex-1 bg-slate-950 border border-purple-500/50 rounded-lg p-2.5 text-slate-300 text-xs font-mono outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-500 transition-all"
                    />
                    <button type="button" onClick={handleScanSubmit} className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-medium transition-colors text-sm shadow-lg shadow-purple-900/20">
                      Decodificar
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2 ml-1">Puedes conectar un escáner USB y disparar aquí, o bien rellenar el formulario a mano abajo.</p>
                </div>
              )}
              
              <form onSubmit={handleCreateMovement} className="space-y-5">
                
                {/* Cuadrícula de 2 columnas para organizar la gran cantidad de datos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  
                  {/* Columna Izquierda: Producto y Documento */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Producto Afectado <span className="text-red-500">*</span></label>
                      <select required value={movData.productId || ''} onChange={e => setMovData({...movData, productId: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 overflow-hidden text-ellipsis">
                        <option value="">Seleccione un producto</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.measureUnit} rest.)</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Cantidad a mover <span className="text-red-500">*</span></label>
                      <input type="number" min="1" required value={movData.quantity} onChange={e => setMovData({...movData, quantity: parseInt(e.target.value)})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                       <div>
                         <label className="block text-[11px] text-slate-400 mb-1 font-bold text-emerald-400">Fecha Operación</label>
                         <input type="date" required value={movData.date || ''} onChange={e => setMovData({...movData, date: e.target.value})} className="w-full bg-emerald-900/20 border border-emerald-700/50 rounded-lg p-2.5 text-white" />
                       </div>
                       <div>
                         <label className="block text-[11px] text-slate-400 mb-1 font-bold">Tipo Docto.</label>
                         <select value={movData.documentType || ''} onChange={e => setMovData({...movData, documentType: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white text-xs">
                           <option value="">Sin Documento</option>
                           <option value="Factura">Factura</option>
                           <option value="Factura Exenta">Factura Exenta</option>
                           <option value="Boleta">Boleta</option>
                           <option value="Boleta Exenta">Boleta Exenta</option>
                           <option value="Guía de Despacho">Guía de Despacho</option>
                           <option value="Nota de Crédito">Nota de Crédito</option>
                           <option value="Nota de Débito">Nota de Débito</option>
                           <option value="Otro">Otro</option>
                         </select>
                       </div>
                       <div>
                         <label className="block text-[11px] text-slate-400 mb-1 font-bold">Núm. Docto.</label>
                         <input type="text" placeholder="Ej: 1544" value={movData.documentNumber || ''} onChange={e => setMovData({...movData, documentNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white text-xs" />
                       </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 bg-slate-800/50 border border-slate-700/50 rounded-lg">
                        <label className="block text-sm text-slate-400 mb-1">Monto Neto ($)</label>
                        <input type="number" step="0.01" value={movData.documentAmount ? Math.round(movData.documentAmount / 1.19) : ''} onChange={e => setMovData({...movData, documentAmount: Math.round(parseFloat(e.target.value) * 1.19)})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500" />
                      </div>
                      <div className="p-3 bg-slate-800 border border-slate-700 rounded-lg">
                        <label className="block text-sm font-bold text-slate-200 mb-1">Monto Total ($)</label>
                        <input type="number" step="0.01" value={movData.documentAmount || ''} onChange={e => setMovData({...movData, documentAmount: parseFloat(e.target.value)})} className="w-full bg-slate-950 border border-blue-500/50 rounded-lg p-2.5 text-white font-bold text-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
                      </div>
                    </div>
                  </div>

                  {/* Columna Derecha: Relaciones y Contabilidad */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-emerald-400 mb-1">Proveedor Relacionado</label>
                      <select value={movData.supplierId || ''} onChange={e => setMovData({...movData, supplierId: e.target.value})} className="w-full bg-emerald-950/20 border border-emerald-700/50 rounded-lg p-2.5 text-white focus:border-emerald-500">
                        <option value="">Opcional / Mov Interno</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} (RUT: {s.rut})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Centro de Costo</label>
                      <input type="text" placeholder="Ej: Administración, Obra 1" value={movData.costCenter} onChange={e => setMovData({...movData, costCenter: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Área de Unidades</label>
                      <input type="text" value={movData.unitArea} onChange={e => setMovData({...movData, unitArea: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Descripción / Razón de Carga</label>
                      <input type="text" value={movData.reason || ''} onChange={e => setMovData({...movData, reason: e.target.value})} placeholder="Ej: Abastecimiento inicial" className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
                    </div>
                  </div>
                  
                </div>

                <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                  <div className="text-xs text-slate-500">
                    *Tip: Puedes usar la función "Escanear Factura" para rellenar esto automáticamente.
                  </div>
                  <div className="flex space-x-3">
                    <button type="button" onClick={() => setShowMovementModal(false)} className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors">Cancelar</button>
                    <button type="submit" className={`px-6 py-2 rounded-lg font-medium transition-colors text-white shadow-lg ${movData.type === 'ENTRADA' ? 'shadow-emerald-900/20 bg-emerald-600 hover:bg-emerald-500' : 'shadow-orange-900/20 bg-orange-600 hover:bg-orange-500'}`}>
                      Confirmar Operación
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PORTAL ESCANER INDEPENDIENTE */}
      {showScanModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-purple-500/50 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 to-indigo-500 animate-pulse"></div>
            <div className="p-8 text-center space-y-6">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-purple-500/20 text-purple-400 mb-2 animate-bounce">
                <ScanBarcode size={32} />
              </div>
              <h3 className="text-2xl font-bold text-white">Escáner Listo</h3>
              <p className="text-slate-400 text-sm">
                Apunta tu lector de código de barras USB al <strong className="text-white">Timbre Electrónico (TED)</strong> de la factura física o pantalla y dispara.
              </p>
              
              <form onSubmit={handleScanSubmit}>
                <input 
                  type="text" 
                  autoFocus 
                  value={scanInput}
                  onChange={e => setScanInput(e.target.value)}
                  placeholder="Esperando lectura del láser..."
                  className="w-full bg-slate-950 border border-purple-500/30 rounded-lg p-3 text-center text-purple-400 font-mono text-xs focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none transition-all"
                  autoComplete="off"
                />
              </form>

              <button onClick={() => { setShowScanModal(false); setScanInput(''); }} className="mt-4 text-slate-500 hover:text-white transition-colors text-sm underline">
                Cancelar y regresar
              </button>
            </div>
          </div>
        </div>
      )}\n

      {/* DELETE MOVEMENT CONFIRMATION MODAL */}
      {showDeleteModal && movToDelete && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-red-500/30 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="h-1 w-full bg-red-500"></div>
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
                <Trash2 size={28} className="text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-white">¿Eliminar Movimiento?</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Esta acción es <strong className="text-red-400">irreversible</strong>. Se eliminará el movimiento{' '}
                <span className="text-white font-semibold">#{movToDelete.id}</span> y el stock del producto{' '}
                <span className="text-blue-400 font-semibold">{movToDelete.product?.name}</span> será{' '}
                <strong className="text-white">revertido automáticamente</strong>.
              </p>
              <div className="bg-slate-800/80 rounded-lg p-3 text-xs text-slate-400 text-left space-y-1 border border-slate-700">
                <div><span className="text-slate-500">Tipo:</span> <span className={movToDelete.type === 'ENTRADA' ? 'text-emerald-400 font-bold' : 'text-orange-400 font-bold'}>{movToDelete.type}</span></div>
                <div><span className="text-slate-500">Cantidad:</span> <span className="text-white">{movToDelete.quantity} {movToDelete.product?.measureUnit}</span></div>
                <div><span className="text-slate-500">Fecha:</span> <span className="text-white">{new Date(movToDelete.date).toLocaleDateString()}</span></div>
                {movToDelete.documentType && <div><span className="text-slate-500">Documento:</span> <span className="text-white">{movToDelete.documentType} N° {movToDelete.documentNumber || 'S/N'}</span></div>}
              </div>
              <div className="flex space-x-3 pt-2">
                <button
                  onClick={() => { setShowDeleteModal(false); setMovToDelete(null); }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeleteMovement}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition-colors shadow-lg shadow-red-900/30"
                >
                  Sí, eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {showEditProductModal && editProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-blue-500/30 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="h-1 w-full bg-blue-500"></div>
            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-semibold text-white">Editar Producto</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{editProduct.code}</p>
              </div>
              <button onClick={() => { setShowEditProductModal(false); setEditProduct(null); }} className="text-slate-400 hover:text-white transition-colors">✕</button>
            </div>
            <form onSubmit={handleUpdateProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Código (SKU)</label>
                  <input type="text" value={editProduct.code || ''} onChange={e => setEditProduct({...editProduct, code: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Nombre <span className="text-red-500">*</span></label>
                  <input type="text" required value={editProduct.name || ''} onChange={e => setEditProduct({...editProduct, name: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Stock Actual</label>
                  <input type="number" value={editProduct.stock ?? 0} onChange={e => setEditProduct({...editProduct, stock: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Stock Mínimo</label>
                  <input type="number" value={editProduct.minStock ?? 5} onChange={e => setEditProduct({...editProduct, minStock: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Costo Neto Unitario ($)</label>
                  <input type="number" step="0.01" value={editProduct.unitCost ?? 0} onChange={e => setEditProduct({...editProduct, unitCost: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Unidad Medida</label>
                  <select value={editProduct.measureUnit || 'UNIDAD'} onChange={e => setEditProduct({...editProduct, measureUnit: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none">
                    <option value="UNIDAD">Unidad</option>
                    <option value="KG">Kilogramos</option>
                    <option value="LITROS">Litros</option>
                    <option value="METROS">Metros</option>
                    <option value="CAJA">Caja</option>
                  </select>
                </div>
              </div>
              <div className="relative">
                <label className="block text-sm text-slate-400 mb-1">Proveedor Principal <span className="text-slate-600 text-xs">- Opcional</span></label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Buscar proveedor por nombre o RUT..."
                    value={editSupplierSearch}
                    onChange={e => { setEditSupplierSearch(e.target.value); setShowEditSupplierDropdown(true); if(!e.target.value) setEditProduct({...editProduct, supplierId: ''}); }}
                    onFocus={() => setShowEditSupplierDropdown(true)}
                    onBlur={() => setTimeout(() => setShowEditSupplierDropdown(false), 150)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none pr-8"
                  />
                  {editProduct.supplierId && (
                    <button type="button" onClick={() => { setEditProduct({...editProduct, supplierId: ''}); setEditSupplierSearch(''); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-red-400 text-xs px-1">✕</button>
                  )}
                </div>
                {showEditSupplierDropdown && (
                  <div className="absolute z-50 mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-44 overflow-y-auto">
                    <div onMouseDown={() => { setEditProduct({...editProduct, supplierId: ''}); setEditSupplierSearch(''); setShowEditSupplierDropdown(false); }}
                      className="px-4 py-2.5 text-slate-500 text-sm hover:bg-slate-800 cursor-pointer italic">Sin proveedor asignado</div>
                    {suppliers
                      .filter(s => !editSupplierSearch || s.name.toLowerCase().includes(editSupplierSearch.toLowerCase()) || s.rut.includes(editSupplierSearch))
                      .map(s => (
                        <div key={s.id}
                          onMouseDown={() => { setEditProduct({...editProduct, supplierId: s.id}); setEditSupplierSearch(s.name); setShowEditSupplierDropdown(false); }}
                          className={`px-4 py-2.5 cursor-pointer hover:bg-slate-800 transition-colors ${editProduct.supplierId === s.id ? 'bg-blue-900/20 border-l-2 border-blue-500' : ''}`}>
                          <div className="text-sm text-slate-200 font-medium">{s.name}</div>
                          <div className="text-xs text-slate-500 font-mono">{s.rut}</div>
                        </div>
                      ))
                    }
                  </div>
                )}
              </div>
              <div className="pt-4 border-t border-slate-800 flex justify-end space-x-3">
                <button type="button" onClick={() => { setShowEditProductModal(false); setEditProduct(null); }} className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors">Cancelar</button>
                <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-medium transition-colors shadow-lg shadow-blue-900/20">Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default BodegaPanel;
