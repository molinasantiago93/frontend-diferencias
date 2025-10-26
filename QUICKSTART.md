# 🚀 Guía Rápida - Aplicar Cambios

## Opción 1: Aplicar a texar-frontend existente

Si ya tienes `texar-frontend` clonado:

```bash
cd /path/to/texar-frontend

# Copiar archivos modificados
cp /path/to/temos-frontend-diff/src/lib/n8n.ts src/lib/
cp /path/to/temos-frontend-diff/src/pages/Chat.tsx src/pages/
cp /path/to/temos-frontend-diff/vite.config.ts .
cp /path/to/temos-frontend-diff/package.json .
cp /path/to/temos-frontend-diff/vercel.json .
cp /path/to/temos-frontend-diff/.env.example .

# Configurar environment
cp .env.example .env
# Editar .env:
# VITE_API_URL=https://temosai-backend.onrender.com

# Instalar dependencias
npm install

# Desarrollo local
npm run dev
```

---

## Opción 2: Clonar texar-frontend + aplicar patch

```bash
# 1. Clonar texar-frontend
git clone https://github.com/texar-ai/texar-frontend.git temos-frontend
cd temos-frontend

# 2. Aplicar diffs
cd /path/to/temos-frontend-diff
for diff in diffs/*.diff; do
  patch -p0 < "$diff"
done

# 3. Copiar archivos nuevos
cp vercel.json /path/to/temos-frontend/
cp .env.example /path/to/temos-frontend/

# 4. Setup
cd /path/to/temos-frontend
cp .env.example .env
npm install
npm run dev
```

---

## Opción 3: Solo ver diferencias

```bash
cd /path/to/temos-frontend-diff

# Ver README completo
cat README.md

# Ver lista detallada de cambios
cat CHANGES.md

# Ver diffs específicos
cat diffs/n8n.ts.diff
cat diffs/Chat.tsx.diff
cat diffs/vite.config.ts.diff
cat diffs/package.json.diff
```

---

## Variables de Entorno Requeridas

### Desarrollo Local (.env)
```bash
VITE_API_URL=http://localhost:5001
```

### Producción (Vercel)
```bash
VITE_API_URL=https://temosai-backend.onrender.com
```

---

## Comandos de Desarrollo

```bash
# Instalar dependencias
npm install

# Desarrollo local (con proxy al backend)
npm run dev

# Build para producción
npm run build

# Preview del build
npm run preview

# Linting
npm run lint
```

---

## Deploy a Vercel

### Vía Dashboard
1. Ir a https://vercel.com/new
2. Import repository
3. Framework: Vite
4. Root Directory: (vacío o `.`)
5. Environment Variables:
   - Name: `VITE_API_URL`
   - Value: `https://temosai-backend.onrender.com`
6. Deploy

### Vía CLI
```bash
npm install -g vercel
vercel login
vercel --prod
```

---

## Verificar que funciona

### 1. Backend health check
```bash
curl https://temosai-backend.onrender.com/health
```

Debe responder:
```json
{
  "status": "healthy",
  "database": "connected",
  ...
}
```

### 2. Desarrollo local
```bash
npm run dev
# Abrir http://localhost:5173
# Login → Chat → Hacer pregunta
```

### 3. Producción
```bash
# Abrir https://temos-orcin.vercel.app
# Login → Chat → Hacer pregunta
# Verificar en DevTools Console:
#   - VITE_API_URL: https://temosai-backend.onrender.com
#   - Using RAG_API_URL: https://temosai-backend.onrender.com/api/ask
```

---

## Troubleshooting

### Error: "RAG API error"
- Verificar que backend esté live en Render
- Verificar `VITE_API_URL` configurada
- Verificar CORS en backend

### Error: "Cannot find module"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Backend lento/no responde
- Backend de Render (plan free) se duerme después de inactividad
- Primera request puede tardar ~30 segundos
- Solución: Upgrade a plan Starter ($7/mes)

### Build falla en Vercel
- Verificar Node version: 22.x
- Verificar que no existe `@vitejs/plugin-react-swc`
- Verificar logs en Vercel dashboard

---

## Archivos Importantes

| Archivo | Propósito |
|---------|-----------|
| `src/lib/n8n.ts` | **⭐ Integración con backend Flask RAG** |
| `src/pages/Chat.tsx` | UI del chat con fuentes citadas |
| `vite.config.ts` | Proxy para desarrollo local |
| `package.json` | Dependencias y Node version |
| `vercel.json` | Configuración de deploy |
| `.env.example` | Template de variables |

---

## Mantenimiento

### Actualizar desde texar-frontend
```bash
# 1. Ver cambios en texar-frontend
cd /path/to/texar-frontend
git fetch origin
git log HEAD..origin/main

# 2. Si hay cambios, merge cuidadosamente
git merge origin/main

# 3. Resolver conflictos en:
#    - src/lib/n8n.ts (mantener tu versión)
#    - vite.config.ts (mantener proxy)
#    - package.json (mantener engines)

# 4. Test
npm install
npm run dev
npm run build
```

### Sincronizar con temos-backend
- Backend debe responder formato correcto:
  ```json
  {
    "answer": "...",
    "sources": [
      {
        "titulo": "...",
        "fragmento": "...",
        "url": "..."
      }
    ]
  }
  ```

---

## Contacto

- **Backend repo:** https://github.com/texar-ai/temos-backend
- **Frontend deployed:** https://temos-orcin.vercel.app
- **Backend deployed:** https://temosai-backend.onrender.com

---

## Checklist

Antes de deploy:

- [ ] Backend health check funciona
- [ ] Variables de entorno configuradas
- [ ] Build local funciona (`npm run build`)
- [ ] CORS configurado en backend
- [ ] Supabase RLS desactivado (o políticas correctas)
- [ ] Documentos vectorizados en Supabase
- [ ] Frontend conecta con backend (verificar en Console)
- [ ] Chat responde con fuentes citadas

---

Última actualización: 2025-10-26
Versión: 1.0
