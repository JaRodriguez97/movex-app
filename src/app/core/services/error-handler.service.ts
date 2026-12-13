import { Injectable } from '@angular/core';

export interface ParsedApiError {
  message: string;
  isServerError: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ErrorHandlerService {
  parseError(err: any, fallbackMessage: string): ParsedApiError {
    const status = typeof err?.status === 'number' ? err.status : null;

    if (status === 0) {
      return {
        message:
          'Error en la conexión: no fue posible conectar con el servicio. Verifica tu conexión a internet e intenta de nuevo.',
        isServerError: true,
      };
    }

    if (status !== null && status >= 500) {
      const serverMsg =
        err?.error?.message ||
        err?.error?.error?.message ||
        'Error en el servidor. Por favor intenta nuevamente en unos momentos.';
      return {
        message: serverMsg.toLowerCase().includes('servidor')
          ? serverMsg
          : `Error en el servidor (${status}): ${serverMsg}`,
        isServerError: true,
      };
    }

    const clientMsg =
      err?.error?.message ||
      err?.error?.error?.message ||
      (typeof err?.error === 'string' && err.error.trim() ? err.error : null) ||
      err?.message ||
      fallbackMessage;

    return {
      message: clientMsg,
      isServerError: false,
    };
  }
}
