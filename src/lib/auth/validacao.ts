export function emailValido(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function erroNovaSenha(senha: string, confirmacao: string) {
  if (
    senha.length < 8 ||
    senha.length > 72 ||
    !/[A-Za-z]/.test(senha) ||
    !/[0-9]/.test(senha)
  ) {
    return "Use de 8 a 72 caracteres, com letras e números.";
  }

  return senha === confirmacao ? null : "As senhas não coincidem.";
}

export function erroCadastro(dados: {
  nome: string;
  empresa: string;
  email: string;
  senha: string;
  confirmacao: string;
}) {
  if (dados.nome.length < 2 || dados.nome.length > 100) {
    return "Informe seu nome completo.";
  }

  if (dados.empresa.length < 2 || dados.empresa.length > 150) {
    return "Informe o nome do negócio.";
  }

  if (!emailValido(dados.email)) {
    return "Informe um e-mail válido.";
  }

  return erroNovaSenha(dados.senha, dados.confirmacao);
}
