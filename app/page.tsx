"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Store, User, Lock, LogIn } from "lucide-react";

// Inicializamos Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export default function LoginPage() {
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [errorMensaje, setErrorMensaje] = useState("");
  const [cargando, setCargando] = useState(false);
  const router = useRouter();

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMensaje("");
    setCargando(true);

    // Consultamos la tabla de usuarios falsos
    const { data, error } = await supabase
      .from("usuarios_mock")
      .select("*")
      .eq("correo", correo)
      .eq("password", password)
      .single(); // single() porque solo esperamos 1 usuario

    if (error || !data) {
      setErrorMensaje("Credenciales incorrectas. Revisa el correo o la contraseña.");
      setCargando(false);
      return;
    }

    // Redirección basada en el rol del usuario
    if (data.rol === "admin") {
      localStorage.setItem("usuario_sesion", JSON.stringify({ email: data.correo, rol: data.rol }));
      router.push("/admin");
    } else if (data.rol === "cajero") {
      localStorage.setItem("usuario_sesion", JSON.stringify({ email: data.correo, rol: data.rol }));
      router.push("/cajero");
    } else if (data.rol === "cliente") {
      localStorage.setItem("usuario_sesion", JSON.stringify({ email: data.correo, rol: data.rol }));
      router.push("/cliente");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-stone-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        
        {/* Cabecera del Login */}
        <div className="bg-fuchsia-900 px-6 py-8 text-center">
          <div className="mx-auto w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4 backdrop-blur-sm">
            <Store className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Sistema de Restaurante</h1>
          <p className="text-fuchsia-200 mt-1 text-sm">Módulo de Promociones y Lealtad</p>
        </div>

        {/* Formulario */}
        <div className="p-8">
          <h2 className="text-xl font-bold text-stone-900 mb-6 text-center">Iniciar Sesión</h2>
          
          <form onSubmit={manejarLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Correo Electrónico</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-stone-400" />
                </div>
                <input 
                  type="email" 
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-fuchsia-600 focus:border-transparent outline-none text-stone-900"
                  placeholder="ejemplo@escom.mx"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Contraseña</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-stone-400" />
                </div>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-fuchsia-600 focus:border-transparent outline-none text-stone-900"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {errorMensaje && (
              <div className="p-3 bg-rose-50 text-rose-700 text-sm rounded-lg border border-rose-100 text-center">
                {errorMensaje}
              </div>
            )}

            <button
              type="submit"
              disabled={cargando}
              className="w-full flex justify-center items-center gap-2 bg-fuchsia-800 hover:bg-fuchsia-900 text-white font-semibold py-3 px-4 rounded-lg transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {cargando ? 'Verificando...' : (
                <>
                  Entrar al sistema <LogIn className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Credenciales de prueba para el video */}
          <div className="mt-8 pt-6 border-t border-stone-200">
            <p className="text-xs text-stone-500 font-semibold mb-3 uppercase tracking-wider text-center">Credenciales de prueba</p>
            <div className="grid grid-cols-1 gap-2 text-xs text-stone-600">
              <div className="bg-stone-50 p-2 rounded border flex justify-between">
                <span><b>Admin:</b> admin@escom.mx</span> <span>admin123</span>
              </div>
              <div className="bg-stone-50 p-2 rounded border flex justify-between">
                <span><b>Cajero:</b> cajero@escom.mx</span> <span>caja123</span>
              </div>
              <div className="bg-stone-50 p-2 rounded border flex justify-between">
                <span><b>Cliente:</b> cliente@gmail.com</span> <span>cliente123</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}