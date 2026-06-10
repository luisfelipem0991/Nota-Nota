const express = require("express");
const app = express();

app.use(express.json());

// Rutas
const estudiantesRouter = require("./routes/estudiantes");
const profesoresRouter = require("./routes/profesores");
const cursosRouter = require("./routes/cursos");
const calificacionesRouter = require("./routes/calificaciones");

app.use("/api/estudiantes", estudiantesRouter);
app.use("/api/profesores", profesoresRouter);
app.use("/api/cursos", cursosRouter);
app.use("/api/calificaciones", calificacionesRouter);

// Ruta raíz informativa
app.get("/", (req, res) => {
  res.json({
    sistema: "Academia de Música Nota a Nota",
    version: "1.0.0",
    endpoints: {
      estudiantes: "/api/estudiantes",
      profesores: "/api/profesores",
      cursos: "/api/cursos",
      calificaciones: "/api/calificaciones",
    },
  });
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

// Manejo global de errores
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Error interno del servidor." });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🎵 Academia Nota a Nota corriendo en http://localhost:${PORT}`);
});

module.exports = app;