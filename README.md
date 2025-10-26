# Temos Frontend - Diferencias vs texar-frontend

Este repositorio contiene **SOLO los archivos modificados o nuevos** del frontend de Temos comparado con el repositorio base `texar-ai/texar-frontend`.

## 📊 Resumen de Cambios

Este frontend es **99% idéntico** a texar-frontend, con modificaciones específicas para:
- Llamar directamente al backend Flask RAG en lugar de usar n8n + Supabase Edge Functions
- Configurar deploy en Vercel
- Ajustes de compatibilidad (Node 22.x, proxy development)

---

## 🔄 Archivos Modificados

### 1. **src/lib/n8n.ts** - ⭐ CAMBIO PRINCIPAL

**Cambio:** Reemplaza llamada a Supabase Edge Function por llamada directa al backend Flask RAG.

**Original (texar-frontend):**
```typescript
async chat(request: ChatRequest, token?: string): Promise<ChatResponse> {
  const { data, error } = await supabase.functions.invoke('n8n-chat', {
    body: request,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return data as ChatResponse;
}
```

**Modificado (temos):**
```typescript
async chat(request: ChatRequest, token?: string): Promise<ChatResponse> {
  const API_BASE = import.meta.env.VITE_API_URL || 'https://temosai-backend.onrender.com';
  const RAG_API_URL = `${API_BASE}/api/ask`;

  const response = await fetch(RAG_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: lastUserMessage.content,
      top_k: 20,  // Aumentado de 5 a 20
    }),
  });

  const data = await response.json();

  return {
    answer: data.answer,
    citations: data.sources?.map((s: any) => ({
      title: s.titulo,
      snippet: s.fragmento || `${s.tipo} - ${s.fecha}`,
      url: s.url,
    })) || [],
    confidence: 85,
  };
}
```

**Razón:** Arquitectura simplificada - Frontend → Flask Backend (Render) → Supabase (pgvector) → OpenAI

---

### 2. **src/pages/Chat.tsx**

**Cambio:** Ajustes menores en el display de fuentes citadas (formato de snippets con saltos de línea).

**Cambio específico:** Mejorado el formato de visualización de fragmentos citados con `whitespace-pre-wrap` para preservar saltos de línea.

---

### 3. **vite.config.ts**

**Cambio:** Agregado proxy para desarrollo local y configuración de build.

```typescript
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      }
    }
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
}));
```

**Razón:**
- Proxy permite desarrollo local con backend en puerto 5001
- Build config para compatibilidad con Vercel

---

### 4. **package.json**

**Cambios:**
1. Agregado `"engines": { "node": "22.x" }` para Vercel
2. Removido `@vitejs/plugin-react-swc` (causaba errores de platform bindings)
3. Mantenidas todas las demás dependencias idénticas

**Razón:** Compatibilidad con Vercel (Node 22.x requerido)

---

## 📁 Archivos Nuevos

### 5. **vercel.json**

Configuración para deploy en Vercel:

```json
{
  "buildCommand": "npm install && npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

**Razón:** Configurar SPA routing en Vercel

---

### 6. **.env.example**

Template de variables de entorno:

```
VITE_API_URL=http://localhost:5001
```

**Razón:** Documentar variable de entorno necesaria para el backend

---

## 🏗️ Arquitectura

### texar-frontend (Original)
```
Frontend → Supabase Edge Function → n8n Workflow → ¿Backend?
```

### temos-frontend (Modificado)
```
Frontend → Flask Backend (Render) → Supabase pgvector → OpenAI GPT-4o-mini
```

---

## 🚀 Deploy

### Frontend
- **Plataforma:** Vercel
- **URL:** https://temos-orcin.vercel.app
- **Repo:** GitHub auto-deploy desde `main`
- **Environment Variable:** `VITE_API_URL=https://temosai-backend.onrender.com`

### Backend
- **Plataforma:** Render
- **URL:** https://temosai-backend.onrender.com
- **Repo:** https://github.com/texar-ai/temos-backend

---

## 📦 Instalación

Para aplicar estos cambios a texar-frontend:

```bash
# 1. Clonar texar-frontend
git clone https://github.com/texar-ai/texar-frontend.git
cd texar-frontend

# 2. Aplicar cambios desde este repo
cp -r /path/to/temos-frontend-diff/* .

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con la URL de tu backend

# 4. Instalar y correr
npm install
npm run dev
```

---

## ✅ Ventajas de esta Implementación

1. **Más simple** - No requiere n8n ni Supabase Edge Functions
2. **Más rápido** - Llamada directa al backend
3. **Más control** - Backend Flask completamente customizable
4. **Mejor precisión** - top_k=20 (vs ~5 por defecto)
5. **Deploy sencillo** - Solo Vercel + Render

---

## 🔄 Para Volver a texar-frontend Original

Si quieres usar la arquitectura n8n original:

1. Restaurar `src/lib/n8n.ts` original
2. Configurar Supabase Edge Function `n8n-chat`
3. Configurar workflow de n8n
4. Remover proxy de `vite.config.ts`
5. Remover variable `VITE_API_URL`

---

## 📊 Estadísticas

- **Archivos modificados:** 4 (n8n.ts, Chat.tsx, vite.config.ts, package.json)
- **Archivos nuevos:** 2 (vercel.json, .env.example)
- **% de código idéntico:** ~99%
- **Líneas de código cambiadas:** ~80 líneas

---

## 🤝 Compatibilidad

Este frontend es **100% compatible** con el backend en:
- https://github.com/texar-ai/temos-backend

Y mantiene **100% compatibilidad** con los componentes UI, páginas y estructura de texar-frontend.

---

Generado automáticamente - Temos AI RAG System
