"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Clock, Ticket, Trash2, ShoppingCart, LogOut, CheckCircle2, AlertTriangle } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

type Cupon = {
  id: string;
  codigo: string;
  fecha_emision: string;
  promocion: {
    nombre: string;
    tipo: string;
    valor: number;
  };
};

export default function ClientePage() {
  const router = useRouter();
  const [cupones, setCupones] = useState<Cupon[]>([]);
  const [cargando, setCargando] = useState(true);
  const [simulacionExitosa, setSimulacionExitosa] = useState("");
  const [mensajeAdvertencia, setMensajeAdvertencia] = useState(""); // Nuevo estado para advertencias

  // 1. LEER CUPONES Y SU PROMOCIÓN ASOCIADA (JOIN)
  const cargarCupones = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from("cupon")
      .select("id, codigo, fecha_emision, promocion(nombre, tipo, valor)")
      .order("fecha_emision", { ascending: false });

    if (!error && data) {
      // @ts-ignore - Evitar alertas de tipado estricto por el Join de Supabase
      setCupones(data);
    }
    setCargando(false);
  };

  useEffect(() => {
    cargarCupones();
  }, []);

  // 2. CREAR CUPÓN (Validando el panel del administrador)
  const generarCuponRetraso = async () => {
    setMensajeAdvertencia(""); // Limpiar advertencias previas

    // Buscar si hay al menos una promoción activa
    const { data: promoActiva, error: promoError } = await supabase
      .from("promocion")
      .select("id")
      .eq("activa", true)
      .limit(1)
      .single();

    // Si no hay promociones activas, lanzamos la advertencia
    if (promoError || !promoActiva) {
      setMensajeAdvertencia("Aviso: El administrador ha desactivado todas las campañas. No es posible generar compensaciones en este momento.");
      return;
    }

    // Si hay promoción activa, generamos el cupón amarrado a ese id_promocion
    const codigoUnico = `RETRASO-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const { error } = await supabase.from("cupon").insert([
      { 
        codigo: codigoUnico,
        id_promocion: promoActiva.id,
        limite_usos_por_usuario: 1 
      }
    ]);

    if (!error) cargarCupones();
  };

  const eliminarCupon = async (id: string) => {
    const { error } = await supabase.from("cupon").delete().eq("id", id);
    if (!error) cargarCupones();
  };

  const usarEnLinea = async (id: string) => {
    const { error } = await supabase.from("cupon").delete().eq("id", id);
    if (!error) {
      setSimulacionExitosa("¡Simulación exitosa! Se aplicó el descuento a tu carrito en línea.");
      cargarCupones();
      setTimeout(() => setSimulacionExitosa(""), 4000);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-stone-900 text-white px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <Ticket className="h-6 w-6 text-fuchsia-400" />
          <h1 className="text-xl font-bold tracking-wide">
            Mi Perfil <span className="text-stone-400 text-sm font-normal ml-2">| Vista de Cliente</span>
          </h1>
        </div>
        <button onClick={() => router.push("/")} className="flex items-center gap-2 text-sm text-stone-300 hover:text-white transition">
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </button>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 flex flex-col md:flex-row gap-8 mt-8">
        
        {/* Panel Izquierdo */}
        <div className="w-full md:w-1/3">
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-8 text-center flex flex-col items-center">
            <div className="h-16 w-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <Clock className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-stone-900 mb-2">Simular Retraso</h2>
            <p className="text-sm text-stone-500 mb-6">
              Presiona aquí para simular que un repartidor tardó más de 15 minutos.
            </p>
            
            {mensajeAdvertencia && (
              <div className="mb-4 bg-amber-50 text-amber-800 p-3 rounded-lg flex items-start gap-2 text-left text-sm border border-amber-200">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{mensajeAdvertencia}</span>
              </div>
            )}

            <button 
              onClick={generarCuponRetraso}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition shadow-md active:scale-95"
            >
              Generar cupón de disculpa
            </button>
          </div>
        </div>

        {/* Panel Derecho */}
        <div className="w-full md:w-2/3">
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
            <div className="p-6 border-b border-stone-100 bg-stone-50 flex items-center gap-2">
              <Ticket className="h-5 w-5 text-stone-600" />
              <h2 className="text-lg font-bold text-stone-800">Mis Cupones Disponibles</h2>
            </div>

            <div className="p-6 space-y-4">
              {simulacionExitosa && (
                <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl flex items-center gap-3 border border-emerald-100 mb-4 animate-in fade-in">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-medium text-sm">{simulacionExitosa}</span>
                </div>
              )}

              {cargando ? (
                <p className="text-center text-stone-400 animate-pulse py-10">Cargando cupones desde la nube...</p>
              ) : cupones.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-stone-500 font-medium">No tienes cupones disponibles en este momento.</p>
                </div>
              ) : (
                cupones.map((cupon) => (
                  <div key={cupon.id} className="border border-emerald-200 bg-emerald-50 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    
                    <div className="flex-1">
                      {/* Leemos el nombre y valor de la promoción desde la base de datos */}
                      <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1 block">
                        {cupon.promocion?.nombre || "Compensación Automática"}
                      </span>
                      <p className="text-stone-800 text-sm font-medium">
                        ¡Lo sentimos! Tu pedido superó el tiempo de espera. Tienes un beneficio de{" "}
                        <strong className="text-emerald-700">
                          {cupon.promocion?.tipo === "porcentaje" 
                            ? `${cupon.promocion?.valor}%` 
                            : `$${cupon.promocion?.valor} MXN`}
                        </strong>{" "}
                        de descuento.
                      </p>
                      <div className="mt-3 inline-block bg-white border-2 border-dashed border-emerald-300 px-4 py-2 rounded-lg font-mono text-lg font-bold text-emerald-800 tracking-widest">
                        {cupon.codigo}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => usarEnLinea(cupon.id)} className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition">
                        <ShoppingCart className="h-4 w-4" /> Usar en línea
                      </button>
                      <button onClick={() => eliminarCupon(cupon.id)} className="flex items-center justify-center gap-2 text-rose-600 bg-rose-50 hover:bg-rose-100 text-sm font-semibold px-4 py-2.5 rounded-lg transition">
                        <Trash2 className="h-4 w-4" /> Eliminar
                      </button>
                    </div>

                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}