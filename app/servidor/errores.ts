/** Error que la API devuelve tal cual al cliente: { error: { codigo, mensaje, detalles? } }. */
export class ErrorApi extends Error {
  estadoHttp: number;
  codigo: string;
  detalles?: string[];

  constructor(estadoHttp: number, codigo: string, mensaje: string, detalles?: string[]) {
    super(mensaje);
    this.estadoHttp = estadoHttp;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

export const noEncontrado = (que: string) => new ErrorApi(404, 'no_encontrado', `${que} no existe.`);
export const datosInvalidos = (mensaje: string, detalles?: string[]) => new ErrorApi(400, 'datos_invalidos', mensaje, detalles);
export const estadoNoPermite = (mensaje: string) => new ErrorApi(409, 'estado_no_permite', mensaje);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un identificador mal formado se trata igual que uno inexistente. */
export function exigirUuid(valor: unknown, que: string): string {
  if (typeof valor !== 'string' || !UUID.test(valor)) throw noEncontrado(que);
  return valor.toLowerCase();
}
