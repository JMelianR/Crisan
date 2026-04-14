import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Building2, UserPlus, Info, Trash2, DownloadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

const GIRO_MAP = {
  'Combustible': { esCosto: true, tipoGasto: 'Costo directo', subcategoria: ['Diésel', 'Bencina'] },
  'Colación': { esCosto: true, tipoGasto: 'Costo directo', subcategoria: ['Almuerzo'] },
  'Agua': { esCosto: true, tipoGasto: 'Costo directo', subcategoria: ['Agua embotellada'] },
  'Peajes': { esCosto: true, tipoGasto: 'Costo directo', subcategoria: ['Peaje ruta'] },
  'Gasto general': { esCosto: false, tipoGasto: 'Gasto operaciona', subcategoria: ['Útiles de aseo'] },
  'Mantención': { esCosto: true, tipoGasto: 'Gasto operaciona', subcategoria: ['Repuesto'] },
  'Material menor': { esCosto: true, tipoGasto: 'Costo directo', subcategoria: ['Ferretería'] },
  'Hospedaje': { esCosto: false, tipoGasto: 'Gasto operaciona', subcategoria: ['Cena'] },
  'Excepcional': { esCosto: false, tipoGasto: 'Gasto excepciona', subcategoria: ['Otro'] },
};

const ProveedoresPanel = () => {
  const [activeTab, setActiveTab] = useState('matriz');
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedComment, setSelectedComment] = useState(null);

  const [formData, setFormData] = useState({
    rut: '', name: '', paymentMethod: '', paymentTerm: '',
    responsible: '', taxType: 'Factura', industry: '', comment: '',
    esCostoDefault: false, tipoGastoDefault: '', subcategoriaSugerida: ''
  });

  const handleIndustryChange = (giro) => {
    if (!giro) {
      setFormData({
        ...formData, industry: '', esCostoDefault: false, tipoGastoDefault: '', subcategoriaSugerida: ''
      });
      return;
    }
    
    const rules = GIRO_MAP[giro];
    setFormData({
      ...formData,
      industry: giro,
      esCostoDefault: rules.esCosto,
      tipoGastoDefault: rules.tipoGasto,
      subcategoriaSugerida: rules.subcategoria[0]
    });
  };

  const fetchSuppliers = async () => {
    try {
      const res = await axios.get('http://localhost:3000/api/proveedores', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setSuppliers(res.data);
    } catch (err) {
      toast.error('Error cargando proveedores');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleExportExcel = () => {
    if (suppliers.length === 0) {
      toast.error('No hay proveedores para exportar.');
      return;
    }

    const dataToExport = suppliers.map(s => ({
      'ID Sistema': s.id,
      'Nombre / Razón Social': s.name,
      'RUT': s.rut,
      'Giro / Actividad': s.industry || '-',
      'Responsable / Contacto': s.responsible || '-',
      'Medio de Pago': s.paymentMethod || '-',
      'Tiempo de Pago': s.paymentTerm || '-',
      'Tipo de Impuesto': s.taxType || '-',
      '¿Es Costo?': s.esCostoDefault ? 'Sí' : 'No',
      'Tipo de Gasto': s.tipoGastoDefault || '-',
      'Subcategoría': s.subcategoriaSugerida || '-',
      'Comentarios Internos': s.comment || '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Proveedores');
    XLSX.writeFile(workbook, `BaseDatos_Proveedores_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`);
    toast.success('Excel descargado correctamente');
  };

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3000/api/proveedores', formData, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Proveedor creado exitosamente');
      setFormData({ rut: '', name: '', paymentMethod: '', paymentTerm: '', responsible: '', taxType: 'Factura', industry: '', comment: '' });
      setActiveTab('matriz');
      fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al crear proveedor');
    }
  };

  const handleDeleteSupplier = async (id) => {
    if(!window.confirm('¿Desactivar este proveedor?')) return;
    try {
      await axios.delete(`http://localhost:3000/api/proveedores/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      toast.success('Proveedor eliminado');
      fetchSuppliers();
    } catch (err) {
      toast.error('Error al eliminar');
    }
  };

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.rut.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full space-y-6">
      {/* Tabs */}
      <div className="flex space-x-2 border-b border-slate-700 pb-2">
        <button 
          onClick={() => setActiveTab('matriz')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-t-lg transition-colors border-b-2 font-medium ${activeTab === 'matriz' ? 'border-purple-500 text-purple-400 bg-purple-900/10' : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <Building2 size={18} />
          <span>Matriz de Proveedores</span>
        </button>
        <button 
          onClick={() => setActiveTab('nuevo')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-t-lg transition-colors border-b-2 font-medium ${activeTab === 'nuevo' ? 'border-indigo-500 text-indigo-400 bg-indigo-900/10' : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
        >
          <UserPlus size={18} />
          <span>Nuevo Proveedor</span>
        </button>
      </div>

      <div className="flex-1 relative">
        {/* TAB 1: Matriz de Proveedores */}
        {activeTab === 'matriz' && (
          <div className="space-y-4 h-full flex flex-col">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-medium text-white">Lista de Proveedores ({filteredSuppliers.length})</h3>
              
              <div className="flex items-center space-x-3">
                {/* Search Bar */}
                <div className="relative w-72">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search size={16} className="text-slate-500" />
                  </div>
                  <input
                    type="text"
                    placeholder="Buscar por Nombre o RUT..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="pl-9 pr-4 py-2 border border-slate-700 bg-slate-900 rounded-lg text-sm text-white w-full focus:outline-none focus:border-purple-500"
                  />
                </div>
                
                {/* Export Excel Button */}
                <button 
                  onClick={handleExportExcel}
                  className="flex items-center space-x-2 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 hover:bg-emerald-600/30 px-4 py-2 rounded-lg transition-colors text-sm font-medium shadow-sm"
                >
                  <DownloadCloud size={16} />
                  <span>Exportar Excel</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex-1 flex justify-center items-center text-slate-500">Cargando...</div>
            ) : (
              <div className="overflow-auto rounded-xl border border-slate-700 bg-slate-900/50 backdrop-blur-sm flex-1">
                <table className="w-full text-left border-collapse min-w-max">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700 text-slate-300 text-sm">
                      <th className="p-4 font-medium">Nombre</th>
                      <th className="p-4 font-medium">RUT</th>
                      <th className="p-4 font-medium">Responsable</th>
                      <th className="p-4 font-medium">Giro</th>
                      <th className="p-4 font-medium">Medio / Tpo Pago</th>
                      <th className="p-4 font-medium">Tipo de Documento</th>
                      <th className="p-4 font-medium text-center">Notas</th>
                      <th className="p-4 font-medium text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-sm">
                    {filteredSuppliers.length === 0 ? (
                      <tr><td colSpan="8" className="p-8 text-center text-slate-500">No se encontraron resultados...</td></tr>
                    ) : filteredSuppliers.map(s => (
                      <tr key={s.id} className="hover:bg-slate-800/50 transition-colors group">
                        <td className="p-4 text-slate-200 font-medium">{s.name}</td>
                        <td className="p-4 text-slate-400 font-mono">{s.rut}</td>
                        <td className="p-4 text-slate-400">{s.responsible || '-'}</td>
                        <td className="p-4 text-slate-400">{s.industry || '-'}</td>
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-slate-300">{s.paymentMethod || '-'}</span>
                            <span className="text-xs text-slate-500">{s.paymentTerm || '-'}</span>
                          </div>
                        </td>
                        <td className="p-4 text-slate-400">{s.taxType || '-'}</td>
                        <td className="p-4 text-center">
                          {s.comment ? (
                            <button onClick={() => setSelectedComment(s.comment)} className="text-indigo-400 hover:text-indigo-300 p-1.5 bg-indigo-900/20 rounded-lg">
                              <Info size={16} />
                            </button>
                          ) : <span className="text-slate-600">-</span>}
                        </td>
                        <td className="p-4 text-right">
                          <button onClick={() => handleDeleteSupplier(s.id)} className="text-slate-500 hover:text-red-400 transition-colors p-2 rounded-lg hover:bg-slate-800 opacity-0 group-hover:opacity-100">
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Formulario de Creación */}
        {activeTab === 'nuevo' && (
          <div className="h-full flex flex-col items-center py-4">
            <div className="w-full max-w-4xl bg-slate-900/80 border border-slate-700/50 p-8 rounded-2xl shadow-xl">
              <h3 className="text-xl font-medium text-white mb-6 border-b border-slate-800 pb-3">Registrar Nuevo Proveedor</h3>
              
              <form onSubmit={handleCreateSupplier} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Datos Básicos */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider mb-2">Datos Básicos</h4>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Nombre Comercial / Razón Social <span className="text-red-500">*</span></label>
                      <input type="text" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 transition-colors" />
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">RUT <span className="text-red-500">*</span></label>
                      <input type="text" required placeholder="Ej: 12345678-9" value={formData.rut} onChange={e => setFormData({...formData, rut: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 transition-colors" />
                    </div>
                    
                    {/* Giro Autocumplimentable */}
                    <div className="p-4 bg-indigo-900/10 border border-indigo-500/30 rounded-xl space-y-4">
                      <div>
                        <label className="block text-sm text-indigo-300 font-medium mb-1">Actividad / Giro Comercial (Categoría)</label>
                        <select 
                          value={formData.industry} 
                          onChange={e => handleIndustryChange(e.target.value)} 
                          className="w-full bg-slate-950 border border-indigo-500/50 rounded-lg p-2.5 text-white focus:border-indigo-400 outline-none"
                        >
                          <option value="">Seleccionar Categoría...</option>
                          {Object.keys(GIRO_MAP).map(giro => (
                            <option key={giro} value={giro}>{giro}</option>
                          ))}
                        </select>
                      </div>
                      
                      {formData.industry && (
                        <div className="grid grid-cols-2 gap-3 text-sm">
                           <div className="bg-slate-900 p-2 rounded border border-slate-700">
                             <span className="text-slate-500 block text-xs">Es Costo (Default)</span>
                             <span className="text-white">{formData.esCostoDefault ? 'Sí' : 'No'}</span>
                           </div>
                           <div className="bg-slate-900 p-2 rounded border border-slate-700">
                             <span className="text-slate-500 block text-xs">Tipo Gasto (Default)</span>
                             <span className="text-white">{formData.tipoGastoDefault}</span>
                           </div>
                           <div className="bg-slate-900 p-2 rounded border border-slate-700 col-span-2">
                             <span className="text-slate-500 block text-xs mb-1">Subcategoría Sugerida</span>
                             {GIRO_MAP[formData.industry]?.subcategoria.length > 1 ? (
                               <select 
                                 value={formData.subcategoriaSugerida}
                                 onChange={e => setFormData({...formData, subcategoriaSugerida: e.target.value})}
                                 className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-white text-sm focus:border-indigo-500 outline-none"
                               >
                                 {GIRO_MAP[formData.industry].subcategoria.map(sub => (
                                   <option key={sub} value={sub}>{sub}</option>
                                 ))}
                               </select>
                             ) : (
                               <span className="text-white">{formData.subcategoriaSugerida}</span>
                             )}
                           </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Responsable o Contacto Directo</label>
                      <input type="text" value={formData.responsible} onChange={e => setFormData({...formData, responsible: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 transition-colors" />
                    </div>
                  </div>

                  {/* Condiciones Comerciales */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-purple-400 uppercase tracking-wider mb-2">Condiciones Comerciales</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-slate-400 mb-1">Medio de Pago</label>
                        <select value={formData.paymentMethod} onChange={e => setFormData({...formData, paymentMethod: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white">
                          <option value="">Seleccionar...</option>
                          <option value="Transferencia">Transferencia</option>
                          <option value="Efectivo">Efectivo</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Otro">Otro</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm text-slate-400 mb-1">Tiempo de Pago</label>
                        <select value={formData.paymentTerm} onChange={e => setFormData({...formData, paymentTerm: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white">
                          <option value="">Seleccionar...</option>
                          <option value="Al Contado">Al Contado</option>
                          <option value="15 Días">15 Días</option>
                          <option value="30 Días">30 Días</option>
                          <option value="60 Días">60 Días</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Tipo de Documento Tributario</label>
                      <select value={formData.taxType} onChange={e => setFormData({...formData, taxType: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 transition-colors">
                        <option value="Factura">Factura</option>
                        <option value="Factura Exenta">Factura Exenta</option>
                        <option value="Boleta">Boleta</option>
                        <option value="Boleta Exenta">Boleta Exenta</option>
                        <option value="Boleta de Honorarios">Boleta de Honorarios</option>
                        <option value="Nota de Crédito">Nota de Crédito</option>
                        <option value="Nota de Débito">Nota de Débito</option>
                        <option value="Guía de Despacho">Guía de Despacho</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Comentarios o Notas Internas</label>
                      <textarea rows="3" value={formData.comment} onChange={e => setFormData({...formData, comment: e.target.value})} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-indigo-500 transition-colors resize-none"></textarea>
                    </div>
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800 flex justify-end">
                  <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-xl font-medium transition-colors shadow-lg shadow-indigo-900/20">
                    Guardar Proveedor
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Comentarios */}
      {selectedComment && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedComment(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-medium text-white mb-4">Comentarios del Proveedor</h3>
            <p className="text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800">{selectedComment}</p>
            <div className="mt-6 text-right">
              <button onClick={() => setSelectedComment(null)} className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default ProveedoresPanel;
