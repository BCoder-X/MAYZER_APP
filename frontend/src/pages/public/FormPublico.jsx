import "./FormPublico.css";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { PublicoService } from "../../services";
import Icon from "../../components/common/Icon.jsx";
import AspCard from "../../components/public/AspCard.jsx";
import PantallaExito from "../../components/public/PantallaExito.jsx";
import SeccionTipo from "../../components/public/SeccionTipo.jsx";
import SeccionEmpresa from "../../components/public/SeccionEmpresa.jsx";
import SeccionCurso from "../../components/public/SeccionCurso.jsx";
import SeccionSede from "../../components/public/SeccionSede.jsx";
import { ASP_VACIO } from "../../constants/index.js";
import { enfocarId, enfocarCuandoExista } from "../../utils/foco.js";
import {
  soloMayusculas,
  esCampoEmail,
  soloLetras,
  esCampoSoloLetras,
  esCampoSelect,
  validarFechaNacimiento,
  soloDigitos,
} from "../../utils/validaciones.js";

const RE_SOLO_LETRAS = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;

const EMP_VACIO = {
  nombre: "",
  nit: "",
  email: "",
  telefono: "",
  direccion: "",
  nombre_contacto: "",
  cargo_contacto: "",
  ciudad_id: "",
  cupos: "",
};

const TIPO_LABELS = {
  empresa: "Empresa",
  "grupo SENA": "Aprendiz SENA",
  persona: "Independiente",
};

export default function FormPublico() {
  // fase: 'ciudad' → 'sede' → 'form' (pasos 1-3 del formulario). La ciudad y la sede
  // elegidas se conservan en estado durante todo el proceso.
  const [fase, setFase] = useState("ciudad");
  const [step, setStep] = useState(1);
  const [cursos, setCursos] = useState([]);
  const [ciudades, setCiudades] = useState([]);
  const [tipoEntidad, setTipoEntidad] = useState("empresa");
  const [empresa, setEmpresa] = useState(EMP_VACIO);
  const [cursoId, setCursoId] = useState("");
  const [ciudadesSede, setCiudadesSede] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [ciudadSedeId, setCiudadSedeId] = useState("");
  const [sedeId, setSedeId] = useState("");
  const [aspirantes, setAspirantes] = useState([{ ...ASP_VACIO }]);
  const [pdfs, setPdfs] = useState([null]);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");
  // Petición de foco: { id, aspIdx, n, simple }. `aspIdx` != null → la atiende la tarjeta del aspirante
  // (que se despliega si está plegada). `simple` → solo enfocar, sin marcar el campo como inválido.
  const [foco, setFoco] = useState(null);
  const [aviso, setAviso] = useState("");   // región aria-live (altas/bajas de aspirantes)

  useEffect(() => {
    PublicoService.listarCiudades()
      .then((r) => setCiudades(r.data))
      .catch(() => {});
    PublicoService.listarCiudadesConSedes()
      .then((r) => setCiudadesSede(r.data))
      .catch(() => {});
  }, []);

  // Sedes de la ciudad elegida
  useEffect(() => {
    setSedeId("");
    setSedes([]);
    if (!ciudadSedeId) return;
    PublicoService.listarSedes(ciudadSedeId)
      .then((r) => setSedes(r.data))
      .catch(() => {});
  }, [ciudadSedeId]);

  // Los cursos son propios de cada sede
  useEffect(() => {
    setCursoId("");
    setCursos([]);
    if (!sedeId) return;
    PublicoService.listarCursos(sedeId)
      .then((r) => setCursos(r.data))
      .catch(() => {});
  }, [sedeId]);

  useEffect(() => {
    if (tipoEntidad === "persona") {
      setAspirantes([{ ...ASP_VACIO }]);
      setPdfs([null]);
    }
  }, [tipoEntidad]);

  // Al cambiar de pantalla/paso el botón pulsado desaparece del DOM: sin esto el foco cae al <body> y
  // el usuario de teclado vuelve a empezar desde la barra superior. Se lleva al título de la nueva vista.
  const primeraVista = useRef(true);
  useEffect(() => {
    if (primeraVista.current) {
      primeraVista.current = false;
      return;
    }
    // El título ya está en el DOM cuando corre el efecto: se enfoca de inmediato (sin esperar un fotograma),
    // así una pulsación de Tab inmediata parte del lugar correcto.
    document.getElementById("fp-titulo")?.focus({ preventScroll: true });
    window.scrollTo?.({ top: 0 });
  }, [fase, step, enviado]);

  // Atiende las peticiones de foco hechas por validaciones y altas/bajas de aspirantes.
  useEffect(() => {
    if (!foco || foco.aspIdx != null) return undefined;
    if (foco.simple || foco.id === "fp-error") return enfocarCuandoExista(foco.id, { invalido: false });
    return enfocarCuandoExista(foco.id, { errorId: "fp-error" });
  }, [foco]);

  // Muestra el error y lleva el foco al campo que lo causó (o al propio mensaje si no hay campo).
  function fallar(msg, id, aspIdx = null) {
    setError(msg);
    setFoco({ id: id || "fp-error", aspIdx, n: Date.now() });
  }

  function changeAsp(idx, field, val) {
    let valorFinal;
    const tipoDocAsp = aspirantes[idx]?.tipo_documento;
    const esDocNumerico =
      field === "numero_documento" &&
      tipoDocAsp !== "PA" &&
      tipoDocAsp !== "OTRO";
    if (esCampoEmail(field)) valorFinal = val;
    else if (esCampoSelect(field)) valorFinal = val;
    else if (esCampoSoloLetras(field))
      valorFinal = soloMayusculas(soloLetras(val));
    else if (esDocNumerico) valorFinal = soloDigitos(val).slice(0, 15);
    else valorFinal = soloMayusculas(val);
    setAspirantes((prev) => {
      const copia = prev.map((a, i) => (i === idx ? { ...a } : a));
      if (field.includes(".")) {
        const [sec, f] = field.split(".");
        copia[idx] = {
          ...copia[idx],
          [sec]: { ...copia[idx][sec], [f]: valorFinal },
        };
      } else {
        copia[idx] = { ...copia[idx], [field]: valorFinal };
      }
      return copia;
    });
  }

  const addAsp = () => {
    const nuevo = aspirantes.length;
    setAspirantes((p) => [...p, { ...ASP_VACIO }]);
    setPdfs((p) => [...p, null]);
    setAviso(`Aspirante ${nuevo + 1} añadido. Hay ${nuevo + 1} aspirantes.`);
    setFoco({ id: `fp-asp-toggle-${nuevo}`, aspIdx: null, simple: true, n: Date.now() });
  };
  const removeAsp = (idx) => {
    setAspirantes((p) => p.filter((_, i) => i !== idx));
    setPdfs((p) => p.filter((_, i) => i !== idx));
    setAviso(`Aspirante ${idx + 1} quitado. Quedan ${aspirantes.length - 1} aspirantes.`);
    // El botón pulsado desaparece con su tarjeta: el foco pasa a la tarjeta anterior.
    setFoco({ id: `fp-asp-toggle-${Math.max(idx - 1, 0)}`, aspIdx: null, simple: true, n: Date.now() });
  };
  const setPdf = (idx, file) =>
    setPdfs((p) => p.map((v, i) => (i === idx ? file : v)));
  const empCh = (field, val) => {
    const valorFinal = esCampoEmail(field) ? val : soloMayusculas(val);
    setEmpresa((prev) => ({ ...prev, [field]: valorFinal }));
    if (field === "cupos" && tipoEntidad !== "persona") {
      const n = Math.min(Math.max(parseInt(val, 10) || 1, 1), 10);
      setAspirantes((prev) => {
        if (prev.length === n) return prev;
        if (n > prev.length) {
          return [
            ...prev,
            ...Array(n - prev.length)
              .fill(null)
              .map(() => ({ ...ASP_VACIO })),
          ];
        }
        return prev.slice(0, n);
      });
      setPdfs((prev) => {
        if (prev.length === n) return prev;
        if (n > prev.length)
          return [...prev, ...Array(n - prev.length).fill(null)];
        return prev.slice(0, n);
      });
    }
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    for (let i = 0; i < aspirantes.length; i++) {
      const a = aspirantes[i];
      const n = i + 1;
      if (!a.nombre1?.trim()) {
        fallar(`Aspirante ${n}: el primer nombre es obligatorio`, `fp-asp-${i}-nombre1`, i);
        return;
      }
      if (!RE_SOLO_LETRAS.test(a.nombre1.trim())) {
        fallar(`Aspirante ${n}: el primer nombre solo debe contener letras`, `fp-asp-${i}-nombre1`, i);
        return;
      }
      if (a.nombre2?.trim() && !RE_SOLO_LETRAS.test(a.nombre2.trim())) {
        fallar(`Aspirante ${n}: el segundo nombre solo debe contener letras`, `fp-asp-${i}-nombre2`, i);
        return;
      }
      if (!a.apellido1?.trim()) {
        fallar(`Aspirante ${n}: el primer apellido es obligatorio`, `fp-asp-${i}-apellido1`, i);
        return;
      }
      if (!RE_SOLO_LETRAS.test(a.apellido1.trim())) {
        fallar(`Aspirante ${n}: el primer apellido solo debe contener letras`, `fp-asp-${i}-apellido1`, i);
        return;
      }
      if (a.apellido2?.trim() && !RE_SOLO_LETRAS.test(a.apellido2.trim())) {
        fallar(`Aspirante ${n}: el segundo apellido solo debe contener letras`, `fp-asp-${i}-apellido2`, i);
        return;
      }
      if (!a.numero_documento?.trim()) {
        fallar(`Aspirante ${n}: el número de documento es obligatorio`, `fp-asp-${i}-numero_documento`, i);
        return;
      }
      if (a.numero_documento.trim().length < 5) {
        fallar(`Aspirante ${n}: el número de documento debe tener al menos 5 caracteres`, `fp-asp-${i}-numero_documento`, i);
        return;
      }
      if (!a.email?.includes("@")) {
        fallar(`Aspirante ${n}: el correo electrónico es inválido`, `fp-asp-${i}-email`, i);
        return;
      }
      if (!a.telefono?.trim()) {
        fallar(`Aspirante ${n}: el teléfono es obligatorio`, `fp-asp-${i}-telefono`, i);
        return;
      }
      if (a.telefono.trim().length !== 10) {
        fallar(`Aspirante ${n}: el teléfono debe tener 10 dígitos`, `fp-asp-${i}-telefono`, i);
        return;
      }
      if (!a.fecha_nacimiento) {
        fallar(`Aspirante ${n}: la fecha de nacimiento es obligatoria`, `fp-asp-${i}-fecha_nacimiento`, i);
        return;
      }
      {
        const vf = validarFechaNacimiento(a.fecha_nacimiento);
        if (!vf.valido) {
          fallar(`Aspirante ${n}: ${vf.mensaje}`, `fp-asp-${i}-fecha_nacimiento`, i);
          return;
        }
      }
      if (!a.laboral?.nivel_academico) {
        fallar(`Aspirante ${n}: el nivel educativo es obligatorio`, `fp-asp-${i}-laboral-nivel_academico`, i);
        return;
      }
      if (!a.contacto?.nombre?.trim()) {
        fallar(`Aspirante ${n}: el nombre del contacto de emergencia es obligatorio`, `fp-asp-${i}-contacto-nombre`, i);
        return;
      }
      if (!RE_SOLO_LETRAS.test(a.contacto.nombre.trim())) {
        fallar(`Aspirante ${n}: el nombre del contacto de emergencia solo debe contener letras`, `fp-asp-${i}-contacto-nombre`, i);
        return;
      }
      if (!a.contacto?.telefono?.trim()) {
        fallar(`Aspirante ${n}: el teléfono del contacto de emergencia es obligatorio`, `fp-asp-${i}-contacto-telefono`, i);
        return;
      }
      if (a.contacto.telefono.trim().length !== 10) {
        fallar(`Aspirante ${n}: el teléfono del contacto de emergencia debe tener 10 dígitos`, `fp-asp-${i}-contacto-telefono`, i);
        return;
      }
      if (!pdfs[i]) {
        fallar(`Aspirante ${n}: el documento PDF es obligatorio`, `fp-asp-${i}-pdf`, i);
        return;
      }
    }
    setEnviando(true);
    try {
      // Para "persona", el solicitante ES el aspirante: se toman sus datos
      // directamente para evitar duplicidad entre ambos formularios.
      const empresaFinal =
        tipoEntidad === "persona"
          ? {
              ...empresa,
              nombre: [
                aspirantes[0].nombre1,
                aspirantes[0].nombre2,
                aspirantes[0].apellido1,
                aspirantes[0].apellido2,
              ]
                .filter(Boolean)
                .join(" "),
              nombre_contacto: [
                aspirantes[0].nombre1,
                aspirantes[0].nombre2,
                aspirantes[0].apellido1,
                aspirantes[0].apellido2,
              ]
                .filter(Boolean)
                .join(" "),
              nit: aspirantes[0].numero_documento,
              email: aspirantes[0].email,
              telefono: aspirantes[0].telefono,
              cupos: 1,
            }
          : empresa;
      const formData = new FormData();
      formData.append(
        "data",
        JSON.stringify({
          tipo_entidad: tipoEntidad,
          ciudad_sede_id: Number(ciudadSedeId),
          sede_id: Number(sedeId),
          empresa: empresaFinal,
          curso_id: cursoId,
          aspirantes,
        }),
      );
      pdfs.forEach((pdf, i) => {
        if (pdf) formData.append(`pdf_${i}`, pdf);
      });
      await PublicoService.enviarSolicitud(formData);
      setEnviado(true);
    } catch (err) {
      fallar(
        err.response?.data?.error ||
          "Error al enviar la solicitud. Intenta nuevamente.",
      );
    } finally {
      setEnviando(false);
    }
  }

  function continuarPaso2(e) {
    e?.preventDefault();
    setError("");
    const esPersona = tipoEntidad === "persona";
    const labelNit = esPersona
      ? "El número de documento"
      : tipoEntidad === "grupo SENA"
        ? "El número de ficha"
        : "El NIT";
    // Para "persona" el nombre, documento, correo y teléfono se
    // toman del aspirante en el siguiente paso; no se solicitan aquí.
    if (!esPersona) {
      if (!empresa.nombre?.trim()) {
        fallar("El nombre de la empresa/entidad es obligatorio", "fp-emp-nombre");
        return;
      }
      if (!empresa.nombre_contacto?.trim()) {
        fallar("El nombre del solicitante es obligatorio", "fp-emp-nombre_contacto");
        return;
      }
      if (!RE_SOLO_LETRAS.test(empresa.nombre_contacto.trim())) {
        fallar("El nombre del solicitante solo debe contener letras", "fp-emp-nombre_contacto");
        return;
      }
      if (!empresa.nit?.trim()) {
        fallar(`${labelNit} es obligatorio`, "fp-emp-nit");
        return;
      }
      if (empresa.nit.trim().length < 4) {
        fallar(`${labelNit} debe tener al menos 4 caracteres`, "fp-emp-nit");
        return;
      }
      if (!empresa.email?.includes("@")) {
        fallar("El correo electrónico del solicitante es inválido", "fp-emp-email");
        return;
      }
      if (!empresa.telefono?.trim()) {
        fallar("El número de teléfono es obligatorio", "fp-emp-telefono");
        return;
      }
      if (empresa.telefono.trim().length !== 10) {
        fallar("El número de teléfono debe tener 10 dígitos", "fp-emp-telefono");
        return;
      }
      if (empresa.cupos !== "" && empresa.cupos != null) {
        const cuposNum = parseInt(empresa.cupos, 10);
        if (Number.isNaN(cuposNum) || cuposNum < 1) {
          fallar("El número de cupos debe ser un valor válido", "fp-emp-cupos");
          return;
        }
        if (cuposNum > 10) {
          fallar("El máximo de cupos requeridos no debe exceder 10", "fp-emp-cupos");
          return;
        }
      }
    }
    if (!empresa.ciudad_id) {
      fallar("La ciudad es obligatoria", "fp-emp-ciudad_id");
      return;
    }
    if (!cursoId) {
      fallar("Debe seleccionar un curso", "fp-curso");
      return;
    }
    setStep(3);
  }

  function resetFormulario() {
    setEnviado(false);
    setStep(1);
    setFase("ciudad");
    setCiudadSedeId("");
    setSedeId("");
    setAspirantes([{ ...ASP_VACIO }]);
    setPdfs([null]);
    setCursoId("");
    setEmpresa(EMP_VACIO);
    setError("");
  }

  const headingStep1 = {
    title: "Registro de Solicitudes",
    sub: "Seleccione su tipo de perfil para comenzar",
  };

  if (enviado) {
    return (
      <div className="fp-shell">
        <FpTopbar />
        <PantallaExito onReset={resetFormulario} />
      </div>
    );
  }

  if (fase !== "form") {
    const ciudadSel = ciudadesSede.find(
      (c) => String(c.id) === String(ciudadSedeId),
    );
    return (
      <div className="fp-shell">
        <FpTopbar />
        <div className="fp-body" id="fp-main" role="main" tabIndex={-1}>
          <div className="fp-heading">
            <h1 id="fp-titulo" tabIndex={-1}>Registro de Solicitudes</h1>
            <p>
              {fase === "ciudad"
                ? "Seleccione la ciudad donde desea realizar la formación"
                : "Seleccione la sede donde desea realizar la formación"}
            </p>
            {fase === "sede" && (
              <div className="fp-perfil-pill">
                Ciudad:{" "}
                <strong className="fp-label-tipo">{ciudadSel?.nombre}</strong>
              </div>
            )}
          </div>
          <SeccionSede
            fase={fase}
            ciudades={ciudadesSede}
            ciudadId={ciudadSedeId}
            onCiudad={setCiudadSedeId}
            sedes={sedes}
            sedeId={sedeId}
            onSede={setSedeId}
          />
          <div className="fp-actions">
            <button
              type="button"
              className="fp-btn-primary"
              disabled={fase === "ciudad" ? !ciudadSedeId : !sedeId}
              onClick={() => setFase(fase === "ciudad" ? "sede" : "form")}
            >
              Continuar
            </button>
            {fase === "sede" && (
              <button
                type="button"
                className="fp-btn-ghost"
                onClick={() => setFase("ciudad")}
              >
                Volver
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fp-shell">
      <FpTopbar />

      <div className="fp-body" id="fp-main" role="main" tabIndex={-1}>
        <div className="fp-steps">
          <span className="fp-sr-only">Paso {step} de 3</span>
          <div className={"fp-step-dot" + (step === 1 ? " active" : " done")} />
          <div
            className={
              "fp-step-dot" + (step === 2 ? " active" : step > 2 ? " done" : "")
            }
          />
          <div className={"fp-step-dot" + (step === 3 ? " active" : "")} />
        </div>

        <div className="fp-heading">
          <h1 id="fp-titulo" tabIndex={-1}>
            {step === 1
              ? headingStep1.title
              : step === 2
                ? "Registro de Solicitudes"
                : "Datos aspirante"}
          </h1>
          <p>
            {step === 1
              ? headingStep1.sub
              : step === 2
                ? "Complete la información del perfil seleccionado."
                : "Complete la información del aspirante asociada al perfil seleccionado."}
          </p>
          {step > 1 && (
            <div className="fp-perfil-pill">
              Perfil:{" "}
              <strong className="fp-label-tipo">
                {TIPO_LABELS[tipoEntidad]}
              </strong>
            </div>
          )}
        </div>

        {step === 1 && (
          <>
            <SeccionTipo
              tipoEntidad={tipoEntidad}
              onChange={setTipoEntidad}
              onConfirm={() => setStep(2)}
            />
            <div className="fp-actions">
              <button
                type="button"
                className="fp-btn-primary"
                onClick={() => setStep(2)}
              >
                Continuar
              </button>
              <button
                type="button"
                className="fp-btn-ghost"
                onClick={() => setFase("sede")}
              >
                Volver
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <form onSubmit={continuarPaso2} noValidate className="fp-form">
            <SeccionEmpresa
              tipoEntidad={tipoEntidad}
              empresa={empresa}
              ciudades={ciudades}
              onChange={empCh}
            />
            <SeccionCurso
              cursoId={cursoId}
              cursos={cursos}
              onChange={setCursoId}
              sinSede={!sedeId}
            />
            {error && (
              <div className="fp-error" id="fp-error" role="alert" tabIndex={-1}>
                <Icon name="alert-triangle" size={14} /> {error}
              </div>
            )}
            <div className="fp-actions">
              <button
                className="fp-btn-primary"
                type="submit"
              >
                Siguiente
              </button>
              <button
                type="button"
                className="fp-btn-ghost"
                onClick={() => setStep(1)}
              >
                Volver
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleSubmit} className="fp-form">
            <div className="fp-card">
              <div className="fp-card-header-row">
                <div className="fp-card-title fp-card-title--inline">
                  Aspirante{tipoEntidad !== "persona" ? "s" : ""} (
                  {aspirantes.length})
                </div>
                {tipoEntidad !== "persona" && aspirantes.length < 10 && (
                  <button
                    type="button"
                    className="fp-btn-submit"
                    onClick={addAsp}
                  >
                    + Añadir aspirante
                  </button>
                )}
              </div>
              <div className="fp-asp-wrap">
                {aspirantes.map((asp, idx) => (
                  <AspCard
                    key={idx}
                    asp={asp}
                    idx={idx}
                    onChange={changeAsp}
                    onRemove={removeAsp}
                    canRemove={
                      tipoEntidad !== "persona" && aspirantes.length > 1
                    }
                    pdfFile={pdfs[idx]}
                    onPdf={setPdf}
                    foco={foco?.aspIdx === idx ? foco : null}
                    errorId="fp-error"
                  />
                ))}
              </div>
            </div>

            <div className="fp-sr-only" role="status" aria-live="polite">{aviso}</div>

            <div className="fp-consent">
              <strong>Ley 1581/2012 – Habeas Data:</strong> Los datos personales
              recopilados serán tratados exclusivamente por el SENA Sede
              Industrial Palmira con fines de gestión formativa. Al enviar este
              formulario autoriza el tratamiento de sus datos conforme a la
              política de privacidad del SENA. Consulte la{' '}
              <a href="/ayuda#privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</a>{' '}
              y los canales de <a href="/ayuda#contacto" target="_blank" rel="noopener noreferrer">contacto</a>.
            </div>

            {error && (
              <div className="fp-error" id="fp-error" role="alert" tabIndex={-1}>
                <Icon name="alert-triangle" size={14} /> {error}
              </div>
            )}

            <div className="fp-actions">
              <button
                type="submit"
                className="fp-btn-primary"
                disabled={enviando}
              >
                {enviando ? "Enviando solicitud..." : "Enviar solicitud"}
              </button>
              <button
                type="button"
                className="fp-btn-ghost"
                onClick={() => {
                  setError("");
                  setStep(2);
                }}
              >
                Volver
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function FpTopbar() {
  // El aviso del botón «Certificado SENA» aparece al pasar el mouse y al enfocarlo con el teclado;
  // Escape lo descarta sin mover el foco (WCAG 1.4.13) y reaparece en la siguiente interacción.
  const [avisoOculto, setAvisoOculto] = useState(false);
  return (
    <header className="fp-topbar">
      <a href="#fp-main" className="fp-skip" onClick={(e) => { e.preventDefault(); enfocarId("fp-main"); }}>
        Saltar al contenido
      </a>
      <div className="fp-topbar-brand">
        <div className="fp-topbar-logo">
          <img src="/ICON_MAYZER_128.png" alt="MAYZER" />
        </div>
        <div className="fp-topbar-brand-text">
          <div className="fp-topbar-name">Mayzer</div>
          <div className="fp-topbar-sub">Gestión Integral de Cursos</div>
        </div>
      </div>

      <div className="fp-topbar-actions">
        <div
          className={`fp-cert-wrap${avisoOculto ? " fp-cert-oculto" : ""}`}
          onKeyDown={(e) => { if (e.key === "Escape") setAvisoOculto(true); }}
          onMouseEnter={() => setAvisoOculto(false)}
          onFocus={() => setAvisoOculto(false)}
        >
          <a
            aria-describedby="fp-cert-aviso"
            href="https://certificados.sena.edu.co/CertificadoDigital/com.sena.consultacer"
            target="_blank"
            rel="noopener noreferrer"
            className="fp-cert-btn"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="fp-icon-btn"
            >
              <circle cx="12" cy="8" r="6" />
              <path d="M9 12l2 2 4-4" />
              <path d="M8 21v-2a4 4 0 0 1 4-4h0a4 4 0 0 1 4 4v2" />
            </svg>
            Certificado SENA
          </a>
          <div className="fp-cert-tooltip" role="tooltip" id="fp-cert-aviso">
            <strong>
              Valide su certificado en el portal oficial del SENA.
            </strong>
            <br />
            <br />
            Recuerde que debe validar en la página{" "}
            <strong>Certificado SENA Digital</strong> los cursos realizados con
            el SENA y confirmar que no se encuentra certificado en el nivel que
            desea solicitar.
          </div>
        </div>

        <Link to="/login" className="fp-login-btn">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="fp-icon-btn"
          >
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
            <polyline points="10 17 15 12 10 7" />
            <line x1="15" y1="12" x2="3" y2="12" />
          </svg>
          Iniciar sesión
        </Link>
      </div>
    </header>
  );
}
