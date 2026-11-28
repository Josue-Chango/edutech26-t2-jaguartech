import { useState } from 'react';
import type { FormEvent } from 'react';
import * as api from '../api.ts';
import type { ErrorVisible } from '../api.ts';
import { Aviso } from '../componentes/Aviso.tsx';
import { aDatosMaterial, CamposMaterial, DATOS_VACIOS } from '../componentes/CamposMaterial.tsx';
import type { ValorDatos } from '../componentes/CamposMaterial.tsx';
import { Icono } from '../componentes/Iconos.tsx';
import { enlaces, ir, useTitulo } from '../rutas.ts';

export function PantallaNuevo() {
  useTitulo('Crear material');
  const [datos, setDatos] = useState<ValorDatos>(DATOS_VACIOS);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<ErrorVisible | null>(null);

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    if (!datos.titulo.trim()) {
      setError({ mensaje: 'Escribe un título para el material.', detalles: [] });
      return;
    }
    setCreando(true);
    setError(null);
    try {
      const material = await api.crearMaterial(aDatosMaterial(datos));
      // Reemplaza la entrada del historial: "atrás" vuelve a la biblioteca, no al formulario vacío.
      ir(enlaces.material(material.id), true);
    } catch (fallo) {
      setError(api.errorVisible(fallo));
      setCreando(false);
    }
  }

  return (
    <>
      <a className="volver" href={enlaces.biblioteca}>
        <Icono nombre="volver" />
        Mis materiales
      </a>
      <h1>Crear material</h1>
      <p className="entrada">
        Primero ponle nombre. En el siguiente paso añades las páginas con fotos, imágenes o un PDF.
      </p>
      <form className="hoja formulario" onSubmit={(evento) => void crear(evento)} noValidate>
        <CamposMaterial valor={datos} onCambio={setDatos} disabled={creando} />
        <p className="ayuda">Grado, materia y unidad son opcionales: puedes completarlos después.</p>
        {error && (
          <Aviso traer detalles={error.detalles}>
            <p>{error.mensaje}</p>
          </Aviso>
        )}
        <div className="acciones">
          <button type="submit" className="boton boton-principal" disabled={creando}>
            {creando ? 'Creando…' : 'Crear y añadir páginas'}
          </button>
          <a className="boton" href={enlaces.biblioteca}>
            Cancelar
          </a>
        </div>
      </form>
    </>
  );
}
