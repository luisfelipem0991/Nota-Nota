const request = require("supertest");
const app = require("../app");
const { readDB, writeDB } = require("../database/db");

// Limpiar la base de datos antes de cada test
beforeEach(() => {
  writeDB({ estudiantes: [], profesores: [], cursos: [], calificaciones: [] });
});

// ─────────────────────────────────────────────────
// ESTUDIANTES
// ─────────────────────────────────────────────────
describe("ESTUDIANTES", () => {
  const estudianteBase = {
    identificacion: "123",
    nombre: "Ana López",
    edad: 20,
    instrumentoPrincipal: "Piano",
    nivel: "basico",
    fechaIngreso: "2024-01-15",
  };

  test("POST /api/estudiantes — matricular estudiante", async () => {
    const res = await request(app).post("/api/estudiantes").send(estudianteBase);
    expect(res.statusCode).toBe(201);
    expect(res.body.estudiante.nombre).toBe("Ana López");
  });

  test("POST /api/estudiantes — falla si faltan campos", async () => {
    const res = await request(app).post("/api/estudiantes").send({ nombre: "Incompleto" });
    expect(res.statusCode).toBe(400);
  });

  test("POST /api/estudiantes — falla si identificación duplicada", async () => {
    await request(app).post("/api/estudiantes").send(estudianteBase);
    const res = await request(app).post("/api/estudiantes").send(estudianteBase);
    expect(res.statusCode).toBe(409);
  });

  test("GET /api/estudiantes — listar todos", async () => {
    await request(app).post("/api/estudiantes").send(estudianteBase);
    const res = await request(app).get("/api/estudiantes");
    expect(res.statusCode).toBe(200);
    expect(res.body.total).toBe(1);
  });

  test("GET /api/estudiantes?instrumento=Piano — filtrar por instrumento", async () => {
    await request(app).post("/api/estudiantes").send(estudianteBase);
    const res = await request(app).get("/api/estudiantes?instrumento=Piano");
    expect(res.body.total).toBe(1);
  });

  test("GET /api/estudiantes?nivel=basico — filtrar por nivel", async () => {
    await request(app).post("/api/estudiantes").send(estudianteBase);
    const res = await request(app).get("/api/estudiantes?nivel=basico");
    expect(res.body.total).toBe(1);
  });

  test("PATCH /api/estudiantes/:id/nivel — actualizar nivel", async () => {
    const created = await request(app).post("/api/estudiantes").send(estudianteBase);
    const id = created.body.estudiante.id;
    const res = await request(app).patch(`/api/estudiantes/${id}/nivel`).send({ nivel: "intermedio" });
    expect(res.statusCode).toBe(200);
    expect(res.body.estudiante.nivel).toBe("intermedio");
  });

  test("DELETE /api/estudiantes/:id — retirar estudiante", async () => {
    const created = await request(app).post("/api/estudiantes").send(estudianteBase);
    const id = created.body.estudiante.id;
    const res = await request(app).delete(`/api/estudiantes/${id}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.mensaje).toMatch(/retirado/i);
  });
});

// ─────────────────────────────────────────────────
// PROFESORES
// ─────────────────────────────────────────────────
describe("PROFESORES", () => {
  const profesorBase = {
    identificacion: "P001",
    nombre: "Carlos Ruiz",
    instrumentosQueEnsena: ["Piano", "Guitarra"],
    anosExperiencia: 10,
    horarioDisponibilidad: "Lunes a Viernes 8am-12pm",
  };

  test("POST /api/profesores — registrar profesor", async () => {
    const res = await request(app).post("/api/profesores").send(profesorBase);
    expect(res.statusCode).toBe(201);
    expect(res.body.profesor.nombre).toBe("Carlos Ruiz");
  });

  test("GET /api/profesores — listar todos", async () => {
    await request(app).post("/api/profesores").send(profesorBase);
    const res = await request(app).get("/api/profesores");
    expect(res.body.total).toBe(1);
  });

  test("PUT /api/profesores/:id — actualizar datos", async () => {
    const created = await request(app).post("/api/profesores").send(profesorBase);
    const id = created.body.profesor.id;
    const res = await request(app).put(`/api/profesores/${id}`).send({ anosExperiencia: 15 });
    expect(res.body.profesor.anosExperiencia).toBe(15);
  });

  test("DELETE /api/profesores/:id — no puede eliminarse si tiene cursos", async () => {
    const profRes = await request(app).post("/api/profesores").send(profesorBase);
    const profesorId = profRes.body.profesor.id;
    await request(app).post("/api/cursos").send({
      codigo: "C01",
      nombre: "Piano Básico",
      instrumento: "Piano",
      nivel: "basico",
      profesorId,
      horario: "Lunes 9am",
      cupoMaximo: 10,
    });
    const res = await request(app).delete(`/api/profesores/${profesorId}`);
    expect(res.statusCode).toBe(409);
  });
});

// ─────────────────────────────────────────────────
// CURSOS
// ─────────────────────────────────────────────────
describe("CURSOS", () => {
  let profesorId;

  beforeEach(async () => {
    const profRes = await request(app).post("/api/profesores").send({
      identificacion: "P001",
      nombre: "Carlos Ruiz",
      instrumentosQueEnsena: ["Piano"],
      anosExperiencia: 10,
      horarioDisponibilidad: "Lunes a Viernes",
    });
    profesorId = profRes.body.profesor.id;
  });

  const getCursoBase = (profesorId) => ({
    codigo: "C01",
    nombre: "Piano Básico",
    instrumento: "Piano",
    nivel: "basico",
    profesorId,
    horario: "Lunes 9am",
    cupoMaximo: 5,
  });

  test("POST /api/cursos — crear curso", async () => {
    const res = await request(app).post("/api/cursos").send(getCursoBase(profesorId));
    expect(res.statusCode).toBe(201);
    expect(res.body.curso.codigo).toBe("C01");
  });

  test("POST /api/cursos/id/inscribir — inscribir estudiante", async () => {
    const cursoRes = await request(app).post("/api/cursos").send(getCursoBase(profesorId));
    const cursoId = cursoRes.body.curso.id;

    const estRes = await request(app).post("/api/estudiantes").send({
      identificacion: "E01",
      nombre: "Ana",
      edad: 18,
      instrumentoPrincipal: "Piano",
      nivel: "basico",
      fechaIngreso: "2024-01-01",
    });
    const estudianteId = estRes.body.estudiante.id;

    const res = await request(app).post(`/api/cursos/${cursoId}/inscribir`).send({ estudianteId });
    expect(res.statusCode).toBe(200);
    expect(res.body.cupoDisponible).toBe(4);
  });

  test("POST — falla si se excede el cupo", async () => {
    const cursoRes = await request(app).post("/api/cursos").send({ ...getCursoBase(profesorId), cupoMaximo: 1 });
    const cursoId = cursoRes.body.curso.id;

    const e1 = await request(app).post("/api/estudiantes").send({ identificacion: "E1", nombre: "Est1", edad: 18, instrumentoPrincipal: "Piano", nivel: "basico", fechaIngreso: "2024-01-01" });
    const e2 = await request(app).post("/api/estudiantes").send({ identificacion: "E2", nombre: "Est2", edad: 19, instrumentoPrincipal: "Piano", nivel: "basico", fechaIngreso: "2024-01-01" });

    await request(app).post(`/api/cursos/${cursoId}/inscribir`).send({ estudianteId: e1.body.estudiante.id });
    const res = await request(app).post(`/api/cursos/${cursoId}/inscribir`).send({ estudianteId: e2.body.estudiante.id });
    expect(res.statusCode).toBe(409);
  });
});

// ─────────────────────────────────────────────────
// CALIFICACIONES
// ─────────────────────────────────────────────────
describe("CALIFICACIONES", () => {
  let estudianteId, cursoId;

  beforeEach(async () => {
    const profRes = await request(app).post("/api/profesores").send({
      identificacion: "P001", nombre: "Profe", instrumentosQueEnsena: ["Piano"], anosExperiencia: 5, horarioDisponibilidad: "Lunes",
    });
    const profesorId = profRes.body.profesor.id;

    const cursoRes = await request(app).post("/api/cursos").send({
      codigo: "C01", nombre: "Piano I", instrumento: "Piano", nivel: "basico", profesorId, horario: "Lunes 9am", cupoMaximo: 10,
    });
    cursoId = cursoRes.body.curso.id;

    const estRes = await request(app).post("/api/estudiantes").send({
      identificacion: "E01", nombre: "Ana", edad: 18, instrumentoPrincipal: "Piano", nivel: "basico", fechaIngreso: "2024-01-01",
    });
    estudianteId = estRes.body.estudiante.id;

    await request(app).post(`/api/cursos/${cursoId}/inscribir`).send({ estudianteId });
  });

  test("POST /api/calificaciones — registrar calificación", async () => {
    const res = await request(app).post("/api/calificaciones").send({
      estudianteId, cursoId, periodo: "2024-1", notaTeorica: 4.0, notaPractica: 4.5,
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.calificacion.notaFinal).toBe(4.3);
    expect(res.body.calificacion.aprobado).toBe(true);
  });

  test("POST — falla con nota fuera de rango", async () => {
    const res = await request(app).post("/api/calificaciones").send({
      estudianteId, cursoId, periodo: "2024-1", notaTeorica: 6, notaPractica: 4,
    });
    expect(res.statusCode).toBe(400);
  });

  test("GET /api/calificaciones/reporte/estudiante/:id — reporte completo", async () => {
    await request(app).post("/api/calificaciones").send({
      estudianteId, cursoId, periodo: "2024-1", notaTeorica: 3.5, notaPractica: 4.0,
    });
    const res = await request(app).get(`/api/calificaciones/reporte/estudiante/${estudianteId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.totalCalificaciones).toBe(1);
    expect(res.body.promedio).toBeDefined();
  });

  test("PUT /api/calificaciones/:id — actualizar nota", async () => {
    const created = await request(app).post("/api/calificaciones").send({
      estudianteId, cursoId, periodo: "2024-1", notaTeorica: 2.0, notaPractica: 2.5,
    });
    const id = created.body.calificacion.id;
    const res = await request(app).put(`/api/calificaciones/${id}`).send({ notaTeorica: 4.0, notaPractica: 4.5 });
    expect(res.body.calificacion.aprobado).toBe(true);
  });
});