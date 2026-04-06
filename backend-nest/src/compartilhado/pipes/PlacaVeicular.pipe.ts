import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import {
  PLACA_VEICULAR_REGEX,
  PLACA_VEICULAR_MENSAGEM_ERRO,
} from '../dominio/constantes/PlacaVeicular.constante';

@Injectable()
export class PlacaVeicularPipe implements PipeTransform<string, string> {
  transform(valor: string): string {
    const normalizada = valor.toUpperCase();

    if (!PLACA_VEICULAR_REGEX.test(normalizada)) {
      throw new BadRequestException(PLACA_VEICULAR_MENSAGEM_ERRO);
    }

    return normalizada;
  }
}
