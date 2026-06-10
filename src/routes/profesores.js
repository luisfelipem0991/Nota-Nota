const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { readDB, writeDB } = require("../database/db");

// POST /api/profesores — Registrar nuevo profesor
router.post("/", (req, res) => {
  const { identificacion, nombre, instrumentosQueEnsena, anosExperiencia, horarioDisponibilidad } = req.body;

  if (!identificacion || !nombre || !instrumentosQueEnsena || anosExperiencia === undefined || !horarioDisponibilidad) {
    return res.status(400).json({ error: "Todos los campos son obligatorios." });
  }

  if (!Array.isArray(instrumentosQueEnsena) || instrumentosQueEnsena.length === 0) {
    return res.status(400).json({ error: "instrumentosQueEnsena debe ser un arreglo con al menos un instrumento." });
  }

  const db = readDB();
  const existe = db.profesores.find((p) => p.identificacion === identificacion);
  if (existe) {
    return res.status(409).json({ error: "Ya existe un profesor con esa identificación." });
  }

  const nuevoProfesor = {
    id: uuidv4(),
    identificacion,
    nombre,
    instrumentosQueEnsena,
    anosExperiencia: Number(anosExperiencia),
    horarioDisponibilidad,
  };

  db.profesores.push(nuevoProfesor);
  writeDB(db);

  res.status(201).json({ mensaje: "Profesor registrado exitosamente.", profesor: nuevoProfesor });
});

// GET /api/profesores — Listar todos los profesores
router.get("/", (req, res) => {
  const { instrumento } = req.query;
  const db = readDB();
  let resultados = [...db.profesores];

  if (instrumento) {
    resultados = resultados.filter((p) =>
      p.instrumentosQueEnsena.some((i) => i.toLowerCase() === instrumento.toLowerCase())
    );
  }

  res.json({ total: resultados.length, profesores: resultados });
});

// GET /api/profesores/:id — Obtener profesor por ID
router.get("/:id", (req, res) => {
  const db = readDB();
  const profesor = db.profesores.find((p) => p.id === req.params.id);
  if (!profesor) return res.status(404).json({ error: "Profesor no encontrado." });
  res.json(profesor);
});

// PUT /api/profesores/:id — Actualizar datos del profesor
router.put("/:id", (req, res) => {
  const db = readDB();
  const idx = db.profesores.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Profesor no encontrado." });

  db.profesores[idx] = { ...db.profesores[idx], ...req.body };
  writeDB(db);

  res.json({ mensaje: "Profesor actualizado.", profesor: db.profesores[idx] });
});

// DELETE /api/profesores/:id — Eliminar profesor
router.delete("/:id", (req, res) => {
  const db = readDB();
  const idx = db.profesores.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Profesor no encontrado." });

  // Verificar si tiene cursos activos
  const cursosAsignados = db.cursos.filter((c) => c.profesorId === req.params.id);
  if (cursosAsignados.length > 0) {
    return res.status(409).json({
      error: "No se puede eliminar el profesor porque tiene cursos asignados.",
      cursos: cursosAsignados.map((c) => ({ codigo: c.codigo, nombre: c.nombre })),
    });
  }

  const eliminado = db.profesores.splice(idx, 1)[0];
  writeDB(db);
  res.json({ mensaje: "Profesor eliminado.", profesor: eliminado });
});

module.exports = router;