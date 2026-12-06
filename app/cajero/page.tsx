"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Html5Qrcode } from "html5-qrcode";
import { ShoppingBag, LogOut, TicketPercent, CheckCircle2, XCircle, Trash2, QrCode, CameraOff, Award, TrendingUp, User, Gift } from "lucide-react";

// Inicializamos Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Menú simulado para la demostración
const MENU_MOCK = [
  { id: 1, nombre: "Tacos al Pastor (Orden)", precio: 85 },
  { id: 2, nombre: "Pizza Pepperoni", precio: 190 },
  { id: 3, nombre: "Refresco de Cola 600ml", precio: 35 },
  { id: 4, nombre: "Rebanada de Pastel", precio: 65 },
];

type ItemCarrito = { id: number; nombre: string; precio: number; cantidad: number };

type EstadoFidelidad = {
  puntos: number;
  cupon: { codigo: string; tipo: string; valor: number } | null;
};

export default function CajeroPage() {
  const router = useRouter();
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [clienteId, setClienteId] = useState<string>(""); // ID del cliente para fidelidad

  // Estados del cupón
  const [codigoInput, setCodigoInput] = useState("");
  const [descuentoAplicado, setDescuentoAplicado] = useState<any>(null);
  const [cuponIdUsado, setCuponIdUsado] = useState<string | null>(null); // Guarda el ID del cupón para borrarlo al cobrar
  const [mensajeCupon, setMensajeCupon] = useState({ texto: "", tipo: "" });
  const [cargandoCupon, setCargandoCupon] = useState(false);
  const [estadoFidelidad, setEstadoFidelidad] = useState<EstadoFidelidad>({ puntos: 0, cupon: null });

  // BLOQUE NUEVO: Estado para abrir o cerrar la cámara del escáner QR
  const [escaneando, setEscaneando] = useState(false);

  // Cargar estado de fidelidad del cliente
  const cargarFidelidad = async (id: string) => {
    if (!id) return;
    const { data, error } = await supabase
      .from("puntos_fidelidad")
      .select("puntos")
      .eq("cliente_id", id)
      .single();

    if (!error && data) {
      setEstadoFidelidad({ puntos: data.puntos || 0, cupon: null });
    }
  };

  // Registrar puntos de fidelidad al cobrar
  const registrarFidelidad = async (monto: number) => {
    if (!clienteId || monto <= 0) return;

    try {
      const response = await fetch("/api/fidelidad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_id: clienteId,
          monto: monto,
          concepto: "Compra en punto de venta"
        }),
      });

      const result = await response.json();
      if (result.ok) {
        setEstadoFidelidad(prev => ({
          puntos: result.puntos_actuales,
          cupon: result.cupon_automatico ? {
            codigo: result.cupon_automatico.codigo,
            tipo: result.cupon_automatico.tipo,
            valor: result.cupon_automatico.valor
          } : null
        }));
      }
    } catch (e) {
      console.error("Error al registrar fidelidad:", e);
    }
  };

  const generarNuevoId = () => {
    const nuevoId = "CLI-" + Math.random().toString(36).substring(2, 9).toUpperCase();
    setClienteId(nuevoId);
    cargarFidelidad(nuevoId);
  };

  // Lógica del carrito
  const agregarAlCarrito = (producto: any) => {
    setCarrito(prev => {
      const existe = prev.find(item => item.id === producto.id);
      if (existe) {
        return prev.map(item => item.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item);
      }
      return [...prev, { ...producto, cantidad: 1 }];
    });
  };

  const limpiarCarrito = () => {
    setCarrito([]);
    setDescuentoAplicado(null);
    setCuponIdUsado(null);
    setCodigoInput("");
    setMensajeCupon({ texto: "", tipo: "" });
  };

  // Lógica matemática
  const subtotal = carrito.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
  
  let montoDescuento = 0;
  if (descuentoAplicado) {
    if (descuentoAplicado.tipo === "porcentaje") {
      montoDescuento = subtotal * (descuentoAplicado.valor / 100);
    } else {
      montoDescuento = descuentoAplicado.valor;
    }
  }
  
  // Evitar que el total sea negativo si el cupón de monto fijo es mayor al subtotal
  const total = Math.max(0, subtotal - montoDescuento);

  // Validación del cupón en Supabase (soporta tanto códigos QR de la tabla cupon como nombres de promocion)
  const validarCodigo = async (codigoAValidar: string) => {
    const texto = codigoAValidar.trim();
    if (!texto) return;

    setCargandoCupon(true);
    setMensajeCupon({ texto: "", tipo: "" });

    // 1. Primero buscamos si es un código único en la tabla "cupon" (ej. RETRASO-A7X9)
    const { data: cuponData } = await supabase
      .from("cupon")
      .select("id, codigo, promocion(nombre, tipo, valor, activa)")
      .ilike("codigo", texto)
      .single();

    if (cuponData && cuponData.promocion) {
      // Extraemos el objeto de promoción de forma segura para evitar errores de TypeScript
      const promo: any = Array.isArray(cuponData.promocion)
        ? cuponData.promocion[0]
        : cuponData.promocion;

      if (promo) {
        setDescuentoAplicado(promo);
        setCuponIdUsado(cuponData.id);
        setMensajeCupon({ texto: `¡Cupón ${cuponData.codigo} aplicado con éxito!`, tipo: "exito" });
        setCargandoCupon(false);
        return;
      }
    }

    // 2. Si no está en "cupon", buscamos una promoción activa cuyo nombre coincida
    const { data, error } = await supabase
      .from("promocion")
      .select("*")
      .eq("activa", true)
      .ilike("nombre", texto)
      .single();

    if (error || !data) {
      setMensajeCupon({ texto: "Cupón no válido, inactivo o expirado.", tipo: "error" });
      setDescuentoAplicado(null);
      setCuponIdUsado(null);
    } else {
      setDescuentoAplicado(data);
      setCuponIdUsado(null);
      setMensajeCupon({ texto: "¡Promoción aplicada con éxito!", tipo: "exito" });
    }
    setCargandoCupon(false);
  };

  const aplicarCupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await validarCodigo(codigoInput);
  };

  // BLOQUE NUEVO: Control directo de la cámara con Html5Qrcode (sin publicidad ni enlaces externos)
  useEffect(() => {
    if (!escaneando) return;

    const html5QrCode = new Html5Qrcode("lector-qr");

    html5QrCode
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (textoEscaneado) => {
          // Al detectar el QR, detenemos la cámara y validamos el código automáticamente
          html5QrCode.stop().then(() => html5QrCode.clear()).catch(() => {});
          setEscaneando(false);
          setCodigoInput(textoEscaneado);
          validarCodigo(textoEscaneado);
        },
        () => {
          // Ignoramos frames sin QR mientras enfoca
        }
      )
      .catch(() => {
        setMensajeCupon({ texto: "No se pudo acceder a la cámara. Revisa los permisos del navegador.", tipo: "error" });
        setEscaneando(false);
      });

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode.stop().then(() => html5QrCode.clear()).catch(() => {});
      }
    };
  }, [escaneando]);

  // BLOQUE NUEVO: Cobrar la orden y eliminar el cupón de la BD si se usó uno único
  const cobrarOrden = async () => {
    if (cuponIdUsado) {
      await supabase.from("cupon").delete().eq("id", cuponIdUsado);
    }

    // Registrar puntos de fidelidad
    await registrarFidelidad(Math.round(subtotal));

    // Mostrar mensaje con puntos ganados
    const puntosGanados = Math.floor((subtotal / 100) * 10);
    let mensaje = `¡Orden cobrada con éxito por $${total.toFixed(2)} MXN!`;

    if (estadoFidelidad.cupon) {
      mensaje += `\n\n🎉 ¡Generado cupón de descuento automático!`;
      mensaje += `\nCódigo: ${estadoFidelidad.cupon.codigo}`;
      mensaje += `\nDescuento: ${estadoFidelidad.cupon.valor}%`;
    } else if (puntosGanados > 0) {
      mensaje += `\n\n+${puntosGanados} puntos ganados`;
    }

    alert(mensaje);
    limpiarCarrito();
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      {/* Barra superior de navegación */}
      <header className="bg-stone-900 text-white px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <ShoppingBag className="h-6 w-6 text-fuchsia-400" />
          <h1 className="text-xl font-bold tracking-wide">Punto de Venta <span className="text-stone-400 text-sm font-normal ml-2">| Vista de Cajero</span></h1>
        </div>
        <button 
          onClick={() => router.push("/")}
          className="flex items-center gap-2 text-sm text-stone-300 hover:text-white transition"
        >
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </button>
      </header>

      {/* Contenedor principal dividido en 2 columnas */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Banner de Fidelidad del Cajero */}
          <section className="bg-gradient-to-r from-fuchsia-600 to-fuchsia-700 text-white p-5 mb-5 rounded-b-2xl">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center">
                    <Award className="h-5 w-5 text-fuchsia-200" />
                  </div>
                  <div>
                    <p className="text-xs text-fuchsia-200">Puntos del cliente</p>
                    <p className="text-xl font-bold">
                      {clienteId ? `${estadoFidelidad.puntos} / 50 pts` : "Selecciona cliente"}
                    </p>
                  </div>
                </div>
                <div>
                  <div className="bg-white/20 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-400 h-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (estadoFidelidad.puntos / 50) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Input Correo Cliente */}
              <div className="mt-4 grid grid-cols-1 gap-3">
                <div>
                  <label className="text-xs text-fuchsia-200">Correo del Cliente</label>
                  <input
                    type="email"
                    value={clienteId}
                    onChange={(e) => {
                      setClienteId(e.target.value);
                      cargarFidelidad(e.target.value);
                    }}
                    placeholder="cliente@correo.com"
                    className="w-full mt-1 px-3 py-2 rounded-lg text-stone-900 focus:ring-2 focus:ring-fuchsia-400 outline-none bg-white"
                  />
                </div>
                {estadoFidelidad.cupon && (
                  <div className="bg-emerald-500/20 border border-emerald-400/30 rounded-xl p-3 text-sm">
                    <span className="font-medium">✓ Cupón generado!</span>
                    <div className="mt-1 font-mono text-xs">{estadoFidelidad.cupon.codigo}</div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Lado izquierdo: Menú de productos */}
          <section className="flex-1 p-6 overflow-y-auto">
            <h2 className="text-lg font-bold text-stone-800 mb-4">Menú Rápido</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {MENU_MOCK.map(prod => (
              <button 
                key={prod.id} 
                onClick={() => agregarAlCarrito(prod)}
                className="bg-white p-4 rounded-xl shadow-sm border border-stone-200 hover:border-fuchsia-500 hover:shadow-md transition text-left flex flex-col justify-between h-32 active:scale-95"
              >
                <span className="font-semibold text-stone-800 leading-tight">{prod.nombre}</span>
                <span className="text-fuchsia-700 font-bold">${prod.precio.toFixed(2)}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Lado derecho: Ticket y cobro (El corazón de tu módulo) */}
        <aside className="w-96 bg-white border-l border-stone-200 flex flex-col shadow-2xl z-10">
          <div className="p-5 border-b border-stone-100 bg-stone-50">
            <h2 className="font-bold text-stone-800 text-lg flex justify-between items-center">
              Orden Actual
              {carrito.length > 0 && (
                <button onClick={limpiarCarrito} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-md transition" title="Limpiar orden">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </h2>
          </div>

          {/* Lista del carrito */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {carrito.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400">
                <ShoppingBag className="h-12 w-12 mb-2 opacity-20" />
                <p className="text-sm">La orden está vacía</p>
              </div>
            ) : (
              carrito.map(item => (
                <div key={item.id} className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-2">
                    <span className="bg-stone-100 text-stone-600 font-medium px-2 py-0.5 rounded text-xs">{item.cantidad}x</span>
                    <span className="text-stone-800 truncate w-32">{item.nombre}</span>
                  </div>
                  <span className="font-medium text-stone-800">${(item.precio * item.cantidad).toFixed(2)}</span>
                </div>
              ))
            )}
          </div>

          {/* Zona de pagos y promociones */}
          <div className="p-5 bg-stone-50 border-t border-stone-200 space-y-4">
            
            {/* Formulario del módulo de promociones */}
            <form onSubmit={aplicarCupon} className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold uppercase text-stone-500 tracking-wider">Código de Promoción</label>
                {/* BLOQUE NUEVO: Botón compacto para activar el escáner QR */}
                <button
                  type="button"
                  disabled={carrito.length === 0}
                  onClick={() => setEscaneando(!escaneando)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-fuchsia-700 hover:text-fuchsia-900 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {escaneando ? (
                    <>
                      <CameraOff className="h-3.5 w-3.5" /> Cerrar cámara
                    </>
                  ) : (
                    <>
                      <QrCode className="h-3.5 w-3.5" /> Escanear QR
                    </>
                  )}
                </button>
              </div>

              {/* BLOQUE NUEVO: Contenedor de la cámara cuando el escáner está activo */}
              {escaneando && (
                <div className="overflow-hidden rounded-lg border border-stone-300 bg-black">
                  <div id="lector-qr" className="w-full" />
                </div>
              )}

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <TicketPercent className="h-4 w-4 text-stone-400" />
                  </div>
                  <input 
                    type="text" 
                    value={codigoInput}
                    onChange={(e) => setCodigoInput(e.target.value)}
                    disabled={carrito.length === 0}
                    placeholder="Ej. RETRASO-A7X9"
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 rounded-lg text-sm focus:ring-2 focus:ring-fuchsia-500 outline-none disabled:bg-stone-100 disabled:cursor-not-allowed text-stone-900"
                  />
                </div>
                <button 
                  type="submit" 
                  disabled={carrito.length === 0 || !codigoInput.trim() || cargandoCupon}
                  className="bg-stone-800 hover:bg-black text-white px-4 rounded-lg text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Aplicar
                </button>
              </div>
              
              {/* Mensajes de retroalimentación del cupón */}
              {mensajeCupon.texto && (
                <div className={`flex items-center gap-1.5 text-xs font-medium mt-1 ${mensajeCupon.tipo === 'exito' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {mensajeCupon.tipo === 'exito' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {mensajeCupon.texto}
                </div>
              )}
            </form>

            <hr className="border-stone-200 border-dashed" />

            {/* Desglose Matemático */}
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              
              {descuentoAplicado && (
                <div className="flex justify-between text-emerald-600 font-medium bg-emerald-50 px-2 py-1 -mx-2 rounded">
                  <span>Descuento ({descuentoAplicado.tipo === 'porcentaje' ? `${descuentoAplicado.valor}%` : `$${descuentoAplicado.valor}`})</span>
                  <span>-${montoDescuento.toFixed(2)}</span>
                </div>
              )}
            </div>
            
            <div className="flex justify-between items-center pt-2">
              <span className="text-lg font-bold text-stone-900">Total</span>
              <span className="text-2xl font-black text-fuchsia-700">${total.toFixed(2)}</span>
            </div>

            <button 
              onClick={cobrarOrden}
              disabled={carrito.length === 0}
              className="w-full mt-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl transition shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              Cobrar Orden
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}