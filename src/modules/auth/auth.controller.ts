import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { TokenRequestDto } from './dto/token-request.dto';
import { TokenResponseDto } from './dto/token-response.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gerar token JWT de demonstracao',
    description:
      'Gera um access_token JWT para testes no Swagger. Use clientId "demo-client" e apiKey "demo-api-key" (ou os valores configurados no ambiente).',
  })
  @ApiOkResponse({ type: TokenResponseDto, description: 'Token JWT gerado com sucesso' })
  @ApiBadRequestResponse({ description: 'Payload invalido' })
  @ApiUnauthorizedResponse({ description: 'Credenciais invalidas' })
  createToken(@Body() body: TokenRequestDto): TokenResponseDto {
    return this.authService.createToken(body.clientId, body.apiKey);
  }
}
