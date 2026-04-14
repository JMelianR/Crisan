import { useContext, useState } from 'react';
import AuthContext from '../context/AuthContext';
import { LogOut, Settings, Package, Users, Truck } from 'lucide-react';
import BodegaPanel from '../components/BodegaPanel';
import ProveedoresPanel from '../components/ProveedoresPanel';

const Dashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [activeView, setActiveView] = useState('config');

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 font-sans">
      {/* Sidebar */}
      <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col z-20">
        <div className="h-16 flex items-center px-6 border-b border-slate-800">
          <span className="font-bold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-teal-400">CRISAN</span>
        </div>
        
        <nav className="p-4 space-y-2 flex-1 relative z-20">
          {(user.role === 'admin' || user.role === 'bodega') && (
            <button 
              onClick={() => setActiveView('bodega')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all ${activeView === 'bodega' ? 'bg-blue-900/30 text-blue-400 border border-blue-800/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}`}
            >
              <Package size={20} />
              <span className="font-medium">Bodega</span>
            </button>
          )}
          {(user.role === 'admin' || user.role === 'rrhh') && (
             <button 
              onClick={() => setActiveView('rrhh')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all ${activeView === 'rrhh' ? 'bg-blue-900/30 text-blue-400 border border-blue-800/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}`}
            >
              <Users size={20} />
              <span className="font-medium">RRHH</span>
            </button>
          )}
          {(user.role === 'admin' || user.role === 'proveedores') && (
             <button 
               onClick={() => setActiveView('proveedores')}
               className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all ${activeView === 'proveedores' ? 'bg-blue-900/30 text-blue-400 border border-blue-800/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}`}
             >
              <Truck size={20} />
              <span className="font-medium">Proveedores</span>
            </button>
          )}
          {user.role === 'admin' && (
            <button 
              onClick={() => setActiveView('config')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all mt-4 ${activeView === 'config' ? 'bg-blue-900/30 text-blue-400 border border-blue-800/30' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}`}
            >
              <Settings size={20} />
              <span className="font-medium">Configuración</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-slate-800 z-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center border border-slate-700">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-white">{user.username}</span>
                <span className="text-xs text-slate-400 capitalize">{user.role}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col bg-slate-950 relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] opacity-20 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(59,130,246,0.3) 0%, rgba(15,23,42,0) 70%)' }}></div>
        
        {/* Header */}
        <header className="h-16 border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-md flex items-center justify-between px-8 z-10">
          <h1 className="text-xl font-semibold text-white capitalize">
            Módulo de {activeView === 'config' ? 'Configuración' : activeView}
          </h1>
          <div className="flex items-center space-x-4">
             <button onClick={logout} className="flex items-center space-x-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 px-4 py-2 rounded-lg transition-all border border-red-500/20 shadow-sm z-20">
               <LogOut size={18} />
               <span className="font-medium text-sm">Cerrar Sesión</span>
             </button>
          </div>
        </header>

        {/* Content */}
        <main className="p-8 flex-1 overflow-y-auto overflow-x-hidden z-10 w-full relative">
          {activeView === 'config' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
              <h2 className="text-2xl font-semibold text-white mb-2">Entidades Dinámicas</h2>
              <p className="text-slate-400 mb-6">Administración general de los parámetros base del sistema.</p>
              
              <div className="rounded-xl border border-dashed border-slate-700 h-64 flex items-center justify-center text-slate-500 bg-slate-900/50">
                Contenido del Módulo 1 en desarrollo...
              </div>
            </div>
          )}
          {activeView === 'bodega' && (
             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl h-full flex flex-col min-h-[500px]">
               <BodegaPanel />
             </div>
          )}
          {activeView === 'proveedores' && (
             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl h-full flex flex-col min-h-[500px]">
               <ProveedoresPanel />
             </div>
          )}
          {(activeView !== 'config' && activeView !== 'bodega' && activeView !== 'proveedores') && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
              <h2 className="text-2xl font-semibold text-white mb-2 capitalize">Panel de {activeView}</h2>
              <p className="text-slate-400 mb-6">Esta sección está pendiente a desarrollo.</p>
              
              <div className="rounded-xl border border-dashed border-slate-700 h-64 flex items-center justify-center text-slate-500 bg-slate-900/50">
                En construcción...
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
export default Dashboard;
