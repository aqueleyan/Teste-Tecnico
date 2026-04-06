import { registerDecorator, ValidationOptions } from 'class-validator';
import {
  PLACA_VEICULAR_REGEX,
  PLACA_VEICULAR_MENSAGEM_ERRO,
} from '../constantes/PlacaVeicular.constante';

export function EhPlacaVeicular(opcoes?: ValidationOptions) {
  return function (objeto: object, propriedade: string) {
    registerDecorator({
      name: 'ehPlacaVeicular',
      target: objeto.constructor,
      propertyName: propriedade,
      options: {
        message: PLACA_VEICULAR_MENSAGEM_ERRO,
        ...opcoes,
      },
      validator: {
        validate(valor: unknown): boolean {
          return typeof valor === 'string' && PLACA_VEICULAR_REGEX.test(valor);
        },
      },
    });
  };
}
