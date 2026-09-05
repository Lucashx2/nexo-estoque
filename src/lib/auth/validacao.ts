export function emailValido(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function erroNovaSenha(senha: string, confirmacao: string) {
  if (senha.length < 8 || senha.length > 72 || !/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) {
    return "Use de 8 a 72 caracteres, com letras e números.";
  }
  return senha === confirmacao ? null : "As senhas não coincidem.";
}
