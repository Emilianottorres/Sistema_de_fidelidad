"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  BadgeDollarSign,
  CalendarDays,
  CircleCheck,
  CircleX,
  Percent,
  Plus,
  Ticket,
  Pencil,
  Trash2
} from "lucide-react";

// Inicializamos Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

type Promocion = {
  id: string;
  nombre: string;
  tipo: string; 
  valor: number;
  fecha_inicio: string;
  fecha_fin: string;
  activa: boolean;
};

export default function PromocionesPage() {
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [cargando, setCargando] = useState(true);
  
  // Estados para el Modal (Formulario)
  const [modalAbierto, setModalAbierto] = useState(false);
  const [promoEditando, setPromoEditando] = useState<Partial<Promocion>>({
    tipo: 'porcentaje',
    activa: true
  });

  // 1. LEER (Read): Cargar datos al iniciar
  const cargarPromociones = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from("promocion")
      .select("*")
      .order("fecha_inicio", { ascending: false });

    if (error) console.error("Error al cargar:", error);
    else setPromociones(data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargarPromociones();
  }, []);

  // 2. CREAR / ACTUALIZAR (Create / Update)
  const guardarPromocion = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (promoEditando.id) {
      // Actualizar existente
      const { error } = await supabase
        .from("promocion")
        .update(promoEditando)
        .eq("id", promoEditando.id);
      if (error) console.error("Error al actualizar:", error);
    } else {
      // Crear nueva
      const { error } = await supabase
        .from("promocion")
        .insert([promoEditando]);
      if (error) console.error("Error al crear:", error);
    }

    setModalAbierto(false);
    cargarPromociones(); // Recargar la lista
  };

  // 3. ELIMINAR (Delete)
  const eliminarPromocion = async (id: string) => {
    if (!window.confirm("¿Seguro que deseas eliminar esta promoción?")) return;
    
    const { error } = await supabase.from("promocion").delete().eq("id", id);
    if (error) console.error("Error al eliminar:", error);
    else cargarPromociones();
  };

  // 4. CAMBIAR ESTADO (Toggle Activa/Inactiva)
  const toggleActiva = async (promo: Promocion) => {
    const { error } = await supabase
      .from("promocion")
      .update({ activa: !promo.activa })
      .eq("id", promo.id);
    
    if (error) console.error("Error al cambiar estado:", error);
    else cargarPromociones();
  };

  const abrirModalNuevo = () => {
    setPromoEditando({ tipo: 'porcentaje', activa: true, valor: 0 });
    setModalAbierto(true);
  };

  const abrirModalEditar = (promo: Promocion) => {
    setPromoEditando(promo);
    setModalAbierto(true);
  };

  // Filtrar para la vista
  const activas = promociones.filter((p) => p.activa);
  const inactivas = promociones.filter((p) => !p.activa);

  // Utilidades de formato visual
  const formatearDescuento = (tipo: string, valor: number) => {
    if (tipo === "porcentaje") return `${valor}%`;
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(valor);
  };

  if (cargando) {
    return <div className="min-h-screen flex items-center justify-center text-stone-500 animate-pulse">Cargando panel...</div>;
  }

  return (
    <main className="min-h-screen bg-stone-100">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        
        {/* ENCABEZADO */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
              Promociones y lealtad
            </h1>
            <p className="mt-2 text-stone-600">
              {activas.length} activas · {inactivas.length} inactivas
            </p>
          </div>
          <button
            onClick={abrirModalNuevo}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-fuchsia-800 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-fuchsia-900 active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" /> Crear nueva promoción
          </button>
        </header>

        {/* LISTA DE PROMOCIONES */}
        {promociones.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
            <Ticket className="h-10 w-10 text-stone-400 mb-4" />
            <h2 className="text-lg font-semibold text-stone-900">Aún no hay promociones</h2>
            <p className="mt-1 text-sm text-stone-600">Crea tu primera promoción para empezar.</p>
          </div>
        ) : (
          <div className="space-y-10">
            {/* SECCIÓN ACTIVAS */}
            {activas.length > 0 && (
              <section>
                <h2 className="mb-4 text-lg font-semibold text-stone-900">Activas ({activas.length})</h2>
                <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {activas.map((p) => <TarjetaPromocion key={p.id} promo={p} onEdit={abrirModalEditar} onDelete={eliminarPromocion} onToggle={toggleActiva} format={formatearDescuento} />)}
                </ul>
              </section>
            )}
            
            {/* SECCIÓN INACTIVAS */}
            {inactivas.length > 0 && (
              <section>
                <h2 className="mb-4 text-lg font-semibold text-stone-900">Inactivas ({inactivas.length})</h2>
                <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {inactivas.map((p) => <TarjetaPromocion key={p.id} promo={p} onEdit={abrirModalEditar} onDelete={eliminarPromocion} onToggle={toggleActiva} format={formatearDescuento} />)}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* MODAL / FORMULARIO */}
        {modalAbierto && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200">
                <h3 className="text-lg font-bold text-stone-900">{promoEditando.id ? 'Editar Promoción' : 'Nueva Promoción'}</h3>
              </div>
              <form onSubmit={guardarPromocion} className="p-6 space-y-4">
                
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1">Nombre de la promoción</label>
                  <input required type="text" value={promoEditando.nombre || ''} onChange={e => setPromoEditando({...promoEditando, nombre: e.target.value})} className="w-full border rounded-lg p-2 text-stone-900 focus:ring-2 focus:ring-fuchsia-600 outline-none bg-white" placeholder="Ej. 15% Buen Fin" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Tipo</label>
                    <select value={promoEditando.tipo} onChange={e => setPromoEditando({...promoEditando, tipo: e.target.value})} className="w-full border rounded-lg p-2 bg-white text-stone-900 outline-none">
                      <option value="porcentaje">Porcentaje (%)</option>
                      <option value="monto_fijo">Monto Fijo ($)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Valor</label>
                    <input required type="number" min="1" value={promoEditando.valor || ''} onChange={e => setPromoEditando({...promoEditando, valor: Number(e.target.value)})} className="w-full border rounded-lg p-2 text-stone-900 bg-white outline-none" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Fecha de Inicio</label>
                    <input required type="date" value={promoEditando.fecha_inicio || ''} onChange={e => setPromoEditando({...promoEditando, fecha_inicio: e.target.value})} className="w-full border rounded-lg p-2 text-stone-900 bg-white outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1">Fecha de Fin</label>
                    <input required type="date" value={promoEditando.fecha_fin || ''} onChange={e => setPromoEditando({...promoEditando, fecha_fin: e.target.value})} className="w-full border rounded-lg p-2 text-stone-900 bg-white outline-none" />
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-2">
                  <input type="checkbox" id="activa" checked={promoEditando.activa} onChange={e => setPromoEditando({...promoEditando, activa: e.target.checked})} className="rounded text-fuchsia-600 w-4 h-4" />
                  <label htmlFor="activa" className="text-sm text-stone-700">Promoción activa inmediatamente</label>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                  <button type="button" onClick={() => setModalAbierto(false)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-lg transition">Cancelar</button>
                  <button type="submit" className="px-4 py-2 bg-fuchsia-800 hover:bg-fuchsia-900 text-white rounded-lg transition">Guardar</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/* --- COMPONENTE TARJETA --- */
function TarjetaPromocion({ promo, onEdit, onDelete, onToggle, format }: any) {
  const esPorcentaje = promo.tipo === "porcentaje";
  const Icono = esPorcentaje ? Percent : BadgeDollarSign;

  return (
    <li className={`flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition ${promo.activa ? "border-emerald-200" : "border-stone-200"}`}>
      <div className={`h-1.5 ${promo.activa ? "bg-emerald-500" : "bg-rose-400"}`} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold leading-snug text-stone-900 truncate">{promo.nombre}</h3>
          
          {/* BOTÓN DE ESTADO (Ahora se le puede hacer clic) */}
          <button 
            onClick={() => onToggle(promo)}
            title={promo.activa ? "Clic para desactivar" : "Clic para activar"}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-transform hover:scale-105 ${
              promo.activa ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
            }`}
          >
            {promo.activa ? <CircleCheck className="h-3.5 w-3.5" /> : <CircleX className="h-3.5 w-3.5" />}
            {promo.activa ? "Activa" : "Inactiva"}
          </button>
          
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex h-11 w-11 items-center justify-center rounded-lg ${promo.activa ? "bg-fuchsia-100 text-fuchsia-900" : "bg-stone-100 text-stone-500"}`}>
            <Icono className="h-5 w-5" />
          </span>
          <div>
            <p className={`text-3xl font-bold tabular-nums ${promo.activa ? "text-stone-900" : "text-stone-400"}`}>{format(promo.tipo, promo.valor)}</p>
            <p className="text-sm text-stone-500">{esPorcentaje ? "de descuento" : "de descuento fijo"}</p>
          </div>
        </div>
      </div>
      
      {/* SECCIÓN DE BOTONES Y FECHAS (Sin el botón de apagado) */}
      <div className="flex items-center justify-between border-t border-dashed border-stone-300 bg-stone-50 px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <CalendarDays className="h-4 w-4" />
          <span>{promo.fecha_inicio} al {promo.fecha_fin}</span>
        </div>
        <div className="flex gap-1">
          <button onClick={() => onEdit(promo)} title="Editar" className="p-1.5 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition">
            <Pencil className="h-4 w-4" />
          </button>
          <button onClick={() => onDelete(promo.id)} title="Eliminar" className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}