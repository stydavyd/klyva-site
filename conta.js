// Os links dos e-mails (confirmar o e-mail e "esqueci a senha") abrem aqui, com o resultado depois
// do # do endereço. O token só fica na memória desta página, e a senha vai direto para o login.
'use strict'

const SERVIDOR = 'https://akxsfaswzimepiecljyk.supabase.co/auth/v1'
const CHAVE = 'sb_publishable_yTWXURllz--0y49KOSPJOg_Bd9HfM1a' // só diz qual é o projeto: não é segredo
const SENHA_MINIMA = 8
const SEM_CONTATO = 'Não deu para falar com o servidor. Confira a internet e tente de novo.'

const el = (id) => document.getElementById(id)
const partes = new URLSearchParams(location.hash.slice(1))
const token = partes.get('access_token')
// Tira o token do endereço, para ele não ficar no histórico nem ir junto se alguém copiar o link.
if (location.hash) history.replaceState(null, '', location.pathname)

function mostrar(id) {
  for (const parte of document.querySelectorAll('main > section')) parte.hidden = parte.id !== id
  el(id).querySelector('h1').focus()
}

if (partes.has('error') || partes.has('error_code')) mostrar('vencido')
else if (token && partes.get('type') === 'recovery') mostrar('senha')
else if (token) mostrar('confirmado')

// Outro link do e-mail aberto nesta mesma aba só muda o #: recomeça com ele.
addEventListener('hashchange', () => location.reload())

function pedir(metodo, caminho, corpo) {
  return fetch(SERVIDOR + caminho, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      apikey: CHAVE,
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(20000)
  })
}

/** Troca a senha. Devolve a frase do erro, ou null se deu certo. */
async function trocar(senha) {
  const r = await pedir('PUT', '/user', { password: senha })
  const codigo = r.ok ? 'ok' : (await r.json().catch(() => ({}))).error_code
  if (codigo === 'weak_password') return 'Essa senha é fácil demais. Escolha outra, mais comprida.'
  if (r.status === 429) return 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.'
  if ((r.status === 401 || r.status === 403) && codigo) {
    mostrar('vencido')
    return ''
  }
  // same_password: a senha escolhida já é a da conta, então ela serve.
  if (!r.ok && codigo !== 'same_password') return SEM_CONTATO
  // Quem trocou a senha por medo de alguém ter entrado: tira a conta de todos os computadores.
  await pedir('POST', '/logout?scope=global', {}).catch(() => {})
  mostrar('pronto')
  return null
}

function conferir(senha, repetida) {
  if (senha.length < SENHA_MINIMA) return `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`
  if (senha !== repetida) return 'As duas senhas estão diferentes.'
  return null
}

el('mostrar').addEventListener('change', (evento) => {
  for (const id of ['nova', 'repetida']) el(id).type = evento.target.checked ? 'text' : 'password'
})

el('formulario').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const senha = el('nova').value
  const problema = conferir(senha, el('repetida').value)
  el('erro').textContent = problema ?? ''
  if (problema) return
  el('salvar').disabled = true
  try {
    el('erro').textContent = (await trocar(senha)) ?? ''
  } catch {
    el('erro').textContent = SEM_CONTATO
  } finally {
    el('salvar').disabled = false
  }
})
