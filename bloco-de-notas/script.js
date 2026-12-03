


// ========================================
// Estrutura de dados e compatibilidade com as notas anteriores
// ========================================

// Localizar um elemento HTML pelo identificador.
function $(id) {
    return document.getElementById(id);
}
// ELEMENTOS DA INTERFACE
const campoTitulo = $('titulo');
const campoConteudo = $('conteudo');
const listaNotas = $('listaNotas');
const campoPesquisa = $('pesquisaNotas');
const botaoLimparPesquisa = $('limparPesquisa');
const contadorResultados = $('contadorResultados');
const coresDestaque = ['#FDE047', '#86EFAC', '#93C5FD', '#F9A8D4', '#FDBA74', '#C4B5FD'];
const agora = () => new Date().toISOString();
const idNovo = () => crypto.randomUUID();
function normalizarTexto(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}
class Nota {
    constructor(d = {}) {
        this.id = d.id || idNovo();
        this.titulo = d.titulo || '';
        this.conteudo = d.conteudo || '';
        this.formato = d.formato || 'texto';
        this.comentarios = Array.isArray(d.comentarios) ? d.comentarios : [];
        this.pasta = d.pasta || '';
        this.fixada = d.fixada === true;
        this.criada = d.criada || null;
        this.editada = d.editada || null;
        this.excluida = d.excluida || null;
    }
}
let notas = [];
let pastas = [];
let notaSelecionada = null;
let comentariosAtuais = [];
let naLixeira = false;
let temporizador;
let intervaloComentario;
let comentarioEmEdicao;
let bloqueado = false;
try {
    notas = JSON.parse(localStorage.getItem('notas') || '[]').map(d => new Nota(d));
    pastas = JSON.parse(localStorage.getItem('pastas') || '[]');
}
catch (erro) {
    bloqueado = true;
    alert('Não foi possível ler os dados locais. Exporte uma cópia dos dados pelo navegador antes de continuar.');
}

// Gravar as notas e pastas no armazenamento local.
function salvarDados() {
    if (bloqueado) {
        return false;
    }
    try {
        localStorage.setItem('notas', JSON.stringify(notas));
        localStorage.setItem('pastas', JSON.stringify(pastas));
        return true;
    }
    catch (erro) {
        $('status').textContent = 'Falha ao salvar: armazenamento indisponível ou cheio.';
        return false;
    }
}

// ========================================
// Filtragem do HTML: somente elementos e atributos autorizados
// ========================================


function limparHTML(html, lista = comentariosAtuais) {
    const modelo = document.createElement('template');
    modelo.innerHTML = html;
    const tags = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'MARK', 'SPAN', 'INPUT'];
    const fundos = coresDestaque.map(c => {
        const e = document.createElement('span');
        e.style.backgroundColor = c;
        return e.style.backgroundColor;
    });
    modelo.content.querySelectorAll('*').forEach(e => {
        if (!tags.includes(e.tagName)) {
            e.replaceWith(document.createTextNode(e.textContent));
            return;
        }
        const fundo = e.style.backgroundColor, cor = e.style.color, id = e.dataset.comentario;
        const tarefa = e.tagName === 'DIV' && e.classList.contains('tarefa');
        const textoTarefa = e.tagName === 'SPAN' && e.classList.contains('tarefa-texto');
        const feita = e.dataset.feita === 'true';
        const caixa = e.tagName === 'INPUT' && e.type === 'checkbox' && e.parentElement?.classList.contains('tarefa');
        if (e.tagName === 'INPUT' && !caixa) {
            e.remove();
            return;
        }
        Array.from(e.attributes).forEach(a => e.removeAttribute(a.name));
        if (e.tagName === 'SPAN' && lista.some(c => c.id === id)) {
            e.dataset.comentario = id;
        }
        if ([...fundos, 'rgb(18, 18, 18)', 'transparent'].includes(fundo)) {
            e.style.backgroundColor = fundo;
        }
        if (['rgb(16, 16, 16)', 'rgb(238, 238, 238)'].includes(cor)) {
            e.style.color = cor;
        }
        if (tarefa) {
            e.className = 'tarefa';
            e.dataset.feita = String(feita);
        }
        if (textoTarefa) {
            e.className = 'tarefa-texto';
        }
        if (caixa) {
            e.type = 'checkbox';
            e.contentEditable = 'false';
            e.setAttribute('aria-label', 'Concluir tarefa');
        }
    });
    modelo.content.querySelectorAll('.tarefa').forEach(t => {
        const caixa = t.querySelector(':scope > input');
        if (caixa && t.dataset.feita === 'true') {
            caixa.setAttribute('checked', '');
        }
    });
    return modelo.innerHTML;
}

// Extrair texto pesquisavel sem as tags HTML.
function extrairTextoNota(nota) {
    if (nota.formato !== 'html') {
        return nota.conteudo;
    }
    const t = document.createElement('template');
    t.innerHTML = nota.conteudo;
    t.content.querySelectorAll('script,style').forEach(e => e.remove());
    t.content.querySelectorAll('div,p,br').forEach(e => {
        if (e.tagName === 'BR') {
            e.replaceWith(' ');
        }
        else {
            e.append(' ');
        }
    });
    return t.content.textContent.replace(/\s+/g, ' ').trim();
}

// ========================================
// Pastas e pesquisa
// ========================================


function atualizarPastas() {
    const filtro = $('filtro').value, pasta = $('pastaNota').value;
    $('filtro').replaceChildren(new Option('Todas as pastas', '*'), new Option('Sem pasta', ''));
    $('pastaNota').replaceChildren(new Option('Sem pasta', ''));
    pastas.forEach(p => {
        $('filtro').add(new Option(p.nome, p.id));
        $('pastaNota').add(new Option(p.nome, p.id));
    });
    $('filtro').value = ['*', '', ...pastas.map(p => p.id)].includes(filtro) ? filtro : '*';
    $('pastaNota').value = pastas.some(p => p.id === pasta) ? pasta : '';
}

// Filtrar e ordenar as notas sem alterar a colecao original.
function notaCorrespondePesquisa(nota, pesquisa) {
    const comentarios = nota.comentarios.map(function(comentario) {
        return comentario.texto + " " + comentario.trecho;
    }).join(" ");

    const textoCompleto = normalizarTexto(
        nota.titulo + " " + extrairTextoNota(nota) + " " + comentarios
    );

    return pesquisa.split(" ").every(function(palavra) {
        return textoCompleto.includes(palavra);
    });
}

// Listar as notas, mantendo as fixadas no inicio.
function listarNotas() {
    listaNotas.replaceChildren();

    const pesquisa = normalizarTexto(campoPesquisa.value);
    const filtro = $('filtro').value;

    const lista = notas.filter(function(nota) {
        return Boolean(nota.excluida) === naLixeira &&
            (filtro === '*' || nota.pasta === filtro) &&
            notaCorrespondePesquisa(nota, pesquisa);
    }).sort(function(a, b) {
        return Number(b.fixada) - Number(a.fixada);
    });

    lista.forEach(function(nota) {
        const item = document.createElement("li");
        const titulo = document.createElement("span");
        titulo.className = "nota-titulo";
        titulo.textContent = (nota.fixada ? "★ " : "") + (nota.titulo || "Sem título");

        const resumo = document.createElement("span");
        resumo.className = "nota-resumo";
        const texto = extrairTextoNota(nota);
        resumo.textContent = texto.length > 90 ? texto.slice(0, 90) + "..." : texto;
        item.append(titulo, resumo);

        if (nota.id === notaSelecionada) {
            item.classList.add("nota-ativa");
        }

        item.tabIndex = 0;
        item.addEventListener("click", function() {
            abrirNota(nota.id);
        });
        item.addEventListener("keydown", function(evento) {
            if (evento.key === "Enter" || evento.key === " ") {
                evento.preventDefault();
                abrirNota(nota.id);
            }
        });
        listaNotas.appendChild(item);
    });

    botaoLimparPesquisa.hidden = campoPesquisa.value.length === 0;
    contadorResultados.textContent = lista.length + (lista.length === 1 ? " nota" : " notas");

    if (lista.length === 0) {
        const mensagem = document.createElement("li");
        mensagem.className = "sem-resultados";
        mensagem.textContent = pesquisa ? "Nenhuma nota encontrada." : "Nenhuma nota salva.";
        listaNotas.appendChild(mensagem);
    }
}

// Criar, renomear ou excluir uma pasta sem apagar notas.
function alterarPasta(acao) {
    if (!salvarPendente()) {
        return;
    }
    const p = pastas.find(p => p.id === $('filtro').value);
    if (acao !== 'nova' && !p) {
        alert('Selecione uma pasta específica.');
        return;
    }
    if (acao === 'excluir') {
        if (!confirm('Excluir a pasta? As notas serão mantidas sem pasta.')) {
            return;
        }
        notas.forEach(n => {
            if (n.pasta === p.id) {
                n.pasta = '';
            }
        });
        pastas = pastas.filter(x => x.id !== p.id);
    }
    else {
        const nome = prompt('Nome da pasta:', p?.nome || '')?.trim();
        if (!nome) {
            return;
        }
        if (pastas.some(x => normalizarTexto(x.nome) === normalizarTexto(nome) && x.id !== p?.id)) {
            alert('Já existe uma pasta com esse nome.');
            return;
        }
        if (acao === 'nova') {
            pastas.push({ id: idNovo(), nome });
        }
        else {
            p.nome = nome;
        }
    }
    atualizarPastas();
    if (notaSelecionada) {
        $('pastaNota').value = notas.find(n => n.id === notaSelecionada)?.pasta || '';
    }
    salvarDados();
    listarNotas();
}

// ========================================
// Salvamento automático, datas e navegação
// ========================================

let fixada = false, sujo = false;

function notaAtual() {
    return notas.find(n => n.id === notaSelecionada);
}

function mostrarDatas() {
    const n = notaAtual();
    const fmt = d => d ? new Date(d).toLocaleString('pt-BR') : 'Não registrada';
    $('datas').textContent = n ? 'Criação: ' + fmt(n.criada) + ' | Última edição: ' + fmt(n.editada) : 'Nova nota';
}

function atualizarFixacao() {
    $('fixar').textContent = fixada ? '★ Fixada' : '☆ Fixar';
    $('fixar').setAttribute('aria-pressed', String(fixada));
}

// Salvar a nota atual e atualizar as datas quando houver mudancas.
function salvarNota(manual = false) {
    clearTimeout(temporizador);
    if (naLixeira || bloqueado) {
        return !bloqueado;
    }
    if (!sujo && !manual) {
        return true;
    }
    sincronizarComentarios();
    const titulo = $('titulo').value.trim(), conteudo = limparHTML(campoConteudo.innerHTML), existente = notaAtual();
    if (!existente && !titulo && !campoConteudo.textContent.trim() && !campoConteudo.querySelector('.tarefa')) {
        sujo = false;
        return true;
    }
    const dados = { titulo, conteudo, formato: 'html', comentarios: structuredClone(comentariosAtuais), pasta: $('pastaNota').value, fixada };
    const mudou = !existente || Object.keys(dados).some(k => JSON.stringify(existente[k]) !== JSON.stringify(dados[k]));
    if (mudou) {
        const n = new Nota({ ...existente, ...dados, criada: existente ? existente.criada : agora(), editada: agora() });
        if (existente) {
            notas[notas.indexOf(existente)] = n;
        }
        else {
            notas.push(n);
        }
        notaSelecionada = n.id;
    }
    if (!salvarDados()) {
        return false;
    }
    sujo = false;
    $('status').textContent = 'Nota salva neste navegador.';
    mostrarDatas();
    // Atualizar somente o botao que depende da existencia da nota.
    // Nao reconfigurar o editor enquanto o usuario seleciona texto.
    $('excluir').disabled = !notaSelecionada;
    listarNotas();
    return true;
}

function salvarPendente() {
    return !sujo || salvarNota();
}

// Agendar o salvamento automatico apos uma alteracao.
function alterado() {
    if (naLixeira) {
        return;
    }
    sujo = true;
    sincronizarComentarios();
    renderizarComentarios();
    atualizarContagem();
    $('status').textContent = 'Salvando…';
    clearTimeout(temporizador);
    temporizador = setTimeout(() => salvarNota(), 500);
}

function modoEditor() {
    const desativado = naLixeira || bloqueado;
    // Evitar redefinir o editor durante o salvamento automatico.
    // A redefinicao pode interromper uma selecao de texto.
    if (campoConteudo.contentEditable !== String(!desativado)) {
        campoConteudo.contentEditable = String(!desativado);
    }
    ['titulo', 'pastaNota', 'fixar', 'salvar'].forEach(id => $(id).disabled = desativado);
    $('barra').querySelectorAll('button').forEach(b => b.disabled = desativado);
    campoConteudo.querySelectorAll('input').forEach(b => b.disabled = desativado);
    $('excluir').hidden = naLixeira;
    $('excluir').disabled = !notaSelecionada;
    $('restaurar').hidden = !naLixeira || !notaSelecionada;
    $('apagar').hidden = !naLixeira || !notaSelecionada;
    $('lixeira').setAttribute('aria-pressed', String(naLixeira));
}

// Limpar o editor depois de salvar alteracoes pendentes.
function novaNota() {
    if (!salvarPendente()) {
        return;
    }
    naLixeira = false;
    notaSelecionada = null;
    comentariosAtuais = [];
    fixada = false;
    sujo = false;
    $('titulo').value = '';
    campoConteudo.replaceChildren();
    $('pastaNota').value = $('filtro').value === '*' ? '' : $('filtro').value;
    $('status').textContent = '';
    atualizarInterface();
    $('titulo').focus();
}

// Carregar uma nota pelo identificador unico.
function abrirNota(id) {
    if (!salvarPendente()) {
        return;
    }
    const n = notas.find(n => n.id === id);
    if (!n) {
        return;
    }
    notaSelecionada = id;
    comentariosAtuais = structuredClone(n.comentarios);
    fixada = n.fixada;
    sujo = false;
    $('titulo').value = n.titulo;
    $('pastaNota').value = n.pasta;
    if (n.formato === 'html') {
        campoConteudo.innerHTML = limparHTML(n.conteudo);
    }
    else {
        campoConteudo.textContent = n.conteudo;
    }
    $('status').textContent = '';
    atualizarInterface();
}

function atualizarInterface() {
    sincronizarComentarios();
    renderizarComentarios();
    atualizarContagem();
    atualizarFixacao();
    mostrarDatas();
    modoEditor();
    listarNotas();
}

// ========================================
// Seleção e formatação sem execCommand
// ========================================


// Validar se a selecao pertence ao editor.
function obterSelecao() {
    const s = window.getSelection();
    if (!s || !s.rangeCount || s.isCollapsed) {
        return null;
    }
    const r = s.getRangeAt(0);
    return campoConteudo.contains(r.startContainer) && campoConteudo.contains(r.endContainer) ? r : null;
}

// Localizar os nos de texto selecionados.
function obterTrechos(r) {
    const lista = [], w = document.createTreeWalker(campoConteudo, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
        const t = w.currentNode;
        if (!r.intersectsNode(t)) {
            continue;
        }
        const inicio = t === r.startContainer ? r.startOffset : 0, fim = t === r.endContainer ? r.endOffset : t.length;
        if (inicio < fim) {
            lista.push({ t, inicio, fim });
        }
    }
    return lista;
}

// Separar os trechos para aplicar marcacoes.
function isolarTrechos(trechos) {
    return trechos.map(({ t, inicio, fim }) => {
        if (fim < t.length) {
            t.splitText(fim);
        }
        if (inicio > 0) {
            t = t.splitText(inicio);
        }
        const m = document.createElement('span');
        t.before(m);
        m.append(t);
        return m;
    });
}

// Remover somente a formatacao solicitada.
function retirarFormato(m, seletor) {
    let alvo = m.parentElement.closest(seletor);
    while (alvo && alvo !== campoConteudo && campoConteudo.contains(alvo)) {
        const pai = m.parentElement, esq = pai.cloneNode(false), dir = pai.cloneNode(false);
        while (pai.firstChild !== m)
            esq.append(pai.firstChild);
        while (m.nextSibling)
            dir.append(m.nextSibling);
        let centro = m;
        if (pai !== alvo) {
            centro = pai.cloneNode(false);
            centro.append(m);
        }
        pai.replaceWith(...[esq, centro, dir].filter(e => e === centro || e.hasChildNodes()));
        m = centro;
        alvo = m.parentElement.closest(seletor);
    }
}

// Aplicar ou retirar formatacao e cores.
function formatar(tag, seletor, cor = null) {
    const r = obterSelecao();
    if (!r) {
        alert('Selecione o texto.');
        return;
    }
    const trechos = obterTrechos(r);
    const remover = !cor && (!tag || trechos.every(x => x.t.parentElement.closest(seletor)));
    const ms = isolarTrechos(trechos);
    ms.forEach(m => {
        if (remover || cor) {
            retirarFormato(m, seletor);
        }
        if (!remover && (cor || !m.parentElement.closest(seletor))) {
            const e = document.createElement(tag);
            if (cor) {
                e.style.backgroundColor = cor;
                e.style.color = '#101010';
            }
            m.before(e);
            e.append(m);
        }
    });
    ms.forEach(m => m.replaceWith(...m.childNodes));
    campoConteudo.normalize();
    window.getSelection().removeAllRanges();
    campoConteudo.focus();
    alterado();
}
const formatos = { bold: ['strong', 'strong,b'], italic: ['em', 'em,i'], underline: ['u', 'u'], strikeThrough: ['s', 's,strike'] };

// FORMATACAO DE TEXTO E MARCA-TEXTO
function formatarTexto(comando) {
    if (formatos[comando]) {
        formatar(...formatos[comando]);
    }
}

function destacarTexto(cor) {
    if (coresDestaque.includes(cor)) {
        formatar('mark', 'mark', cor);
    }
}

function removerDestaque() {
    formatar(null, 'mark');
}

// ========================================
// Checklists: cada linha possui uma caixa e texto editável
// ========================================


// Construir uma tarefa com caixa de selecao e texto.
function criarTarefa(texto = '') {
    const t = document.createElement('div'), c = document.createElement('input'), s = document.createElement('span');
    t.className = 'tarefa';
    t.dataset.feita = 'false';
    c.type = 'checkbox';
    c.contentEditable = 'false';
    c.setAttribute('aria-label', 'Concluir tarefa');
    s.className = 'tarefa-texto';
    if (texto) {
        s.textContent = texto;
    }
    else {
        s.append(document.createElement('br'));
    }
    t.append(c, s);
    return t;
}

function focarTarefa(t) {
    campoConteudo.focus();
    const r = document.createRange();
    r.selectNodeContents(t.querySelector('.tarefa-texto'));
    r.collapse(false);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
}

// Inserir tarefas a partir da selecao ou do cursor.
function inserirChecklist() {
    const s = window.getSelection(), r = s?.rangeCount ? s.getRangeAt(0) : null;
    const dentro = r && campoConteudo.contains(r.startContainer) && campoConteudo.contains(r.endContainer);
    if (dentro && obterTrechos(r).some(x => x.t.parentElement.closest('[data-comentario],.tarefa'))) {
        alert('Selecione texto sem comentários e fora de tarefas existentes.');
        return;
    }
    const texto = dentro ? r.toString() : '';
    const tarefas = (texto ? texto.split(/\r?\n/) : ['']).map(criarTarefa);
    if (dentro) {
        r.deleteContents();
        const bloco = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
        const topo = bloco === campoConteudo ? null : bloco.closest('div,p');
        if (topo && topo !== campoConteudo && campoConteudo.contains(topo)) {
            topo.after(...tarefas);
        }
        else {
            const f = document.createDocumentFragment();
            tarefas.forEach(t => f.append(t));
            r.insertNode(f);
        }
    }
    else {
        campoConteudo.append(...tarefas);
    }
    focarTarefa(tarefas[tarefas.length - 1]);
    alterado();
}
campoConteudo.addEventListener('change', e => {
    if (e.target.matches('.tarefa > input')) {
        const t = e.target.parentElement;
        t.dataset.feita = String(e.target.checked);
        e.target.toggleAttribute('checked', e.target.checked);
        alterado();
    }
});
campoConteudo.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || naLixeira) {
        return;
    }
    const s = window.getSelection(), n = s?.anchorNode;
    const t = (n?.nodeType === 1 ? n : n?.parentElement)?.closest('.tarefa');
    if (!t) {
        return;
    }
    e.preventDefault();
    const nova = criarTarefa();
    t.after(nova);
    focarTarefa(nova);
    alterado();
});

// Contar palavras, caracteres e tarefas concluidas.
function atualizarContagem() {
    const texto = campoConteudo.innerText || '';
    const palavras = texto.trim() ? texto.trim().split(/\s+/).length : 0;
    $('contagem').textContent = palavras + ' palavras · ' + Array.from(texto).length + ' caracteres';
    const ts = Array.from(campoConteudo.querySelectorAll('.tarefa'));
    const feitas = ts.filter(t => t.dataset.feita === 'true').length;
    $('progressoTexto').textContent = ts.length ? feitas + ' de ' + ts.length + ' tarefas' : '';
    $('progresso').hidden = !ts.length;
    $('progresso').max = ts.length || 1;
    $('progresso').value = feitas;
}

// ========================================
// Comentários associados a trechos de texto
// ========================================


function obterMarcacoesComentario(id) {
    return Array.from(campoConteudo.querySelectorAll('[data-comentario]')).filter(e => e.dataset.comentario === id);
}

// Remover comentarios sem texto associado.
function sincronizarComentarios() {
    comentariosAtuais = comentariosAtuais.filter(c => {
        const ms = obterMarcacoesComentario(c.id);
        c.trecho = ms.map(e => e.textContent).join('');
        if (c.trecho.trim()) {
            return true;
        }
        ms.forEach(e => e.removeAttribute('data-comentario'));
        return false;
    });
    campoConteudo.querySelectorAll('[data-comentario]').forEach(e => {
        if (!comentariosAtuais.some(c => c.id === e.dataset.comentario)) {
            e.removeAttribute('data-comentario');
        }
    });
}

// Abrir a janela de criacao ou edicao.
function abrirComentario(c = null) {
    if (naLixeira) {
        return;
    }
    const r = c ? null : obterSelecao();
    if (!c && (!r || !r.toString().trim())) {
        alert('Selecione o texto que deseja comentar.');
        return;
    }
    if (r && obterTrechos(r).some(x => x.t.parentElement.closest('[data-comentario]'))) {
        alert('Esse trecho já possui um comentário.');
        return;
    }
    intervaloComentario = r?.cloneRange();
    comentarioEmEdicao = c?.id || null;
    $('tituloJanelaComentario').textContent = c ? 'Editar comentário' : 'Adicionar comentário';
    $('trechoComentario').textContent = c ? c.trecho : r.toString();
    $('textoComentario').value = c?.texto || '';
    $('janelaComentario').showModal();
    $('textoComentario').focus();
}

function excluirComentario(id) {
    if (!confirm('Excluir este comentário?')) {
        return;
    }
    obterMarcacoesComentario(id).forEach(e => {
        e.removeAttribute('data-comentario');
        if (!e.attributes.length) {
            e.replaceWith(...e.childNodes);
        }
    });
    comentariosAtuais = comentariosAtuais.filter(c => c.id !== id);
    campoConteudo.normalize();
    alterado();
}

// Construir os cartoes de comentarios.
function renderizarComentarios() {
    $('listaComentarios').replaceChildren();
    $('painelComentarios').hidden = !comentariosAtuais.length;
    $('contadorComentarios').textContent = comentariosAtuais.length;
    comentariosAtuais.forEach(c => {
        const a = document.createElement('article');
        a.className = 'cartao-comentario';
        a.dataset.id = c.id;
        [['div', 'comentario-trecho', 'Trecho: ' + c.trecho], ['p', 'comentario-texto', c.texto], ['p', 'comentario-data', new Date(c.data).toLocaleString('pt-BR')]].forEach(([tag, classe, texto]) => {
            const e = document.createElement(tag);
            e.className = classe;
            e.textContent = texto;
            a.append(e);
        });
        if (!naLixeira) {
            const linha = document.createElement('div');
            linha.className = 'comentario-acoes';
            [['Editar', () => abrirComentario(c)], ['Excluir', () => excluirComentario(c.id)]].forEach(([texto, acao]) => {
                const b = document.createElement('button');
                b.textContent = texto;
                if (texto === 'Excluir') b.className = 'excluir-comentario';
                b.onclick = acao;
                linha.append(b);
            });
            a.append(linha);
        }
        $('listaComentarios').append(a);
    });
}
$('formularioComentario').addEventListener('submit', e => {
    e.preventDefault();
    const texto = $('textoComentario').value.trim();
    if (!texto) {
        return;
    }
    if (comentarioEmEdicao) {
        const c = comentariosAtuais.find(c => c.id === comentarioEmEdicao);
        if (c) {
            c.texto = texto;
        }
    }
    else {
        const r = intervaloComentario;
        if (!r || !campoConteudo.contains(r.startContainer) || !campoConteudo.contains(r.endContainer)) {
            return;
        }
        const id = idNovo(), trecho = r.toString();
        isolarTrechos(obterTrechos(r)).forEach(m => m.dataset.comentario = id);
        comentariosAtuais.push({ id, trecho, texto, data: agora() });
    }
    $('janelaComentario').close();
    alterado();
});
campoConteudo.addEventListener('click', e => {
    const id = e.target.closest('[data-comentario]')?.dataset.comentario;
    $('listaComentarios').querySelectorAll('article').forEach(a => {
        a.classList.toggle('ativo', a.dataset.id === id);
        if (a.dataset.id === id && window.getSelection()?.isCollapsed) {
            a.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    });
});

// Funcoes de abertura da janela de comentarios.
function adicionarComentario() {
    abrirComentario();
}

function editarComentario(id) {
    const comentario = comentariosAtuais.find(function(item) {
        return item.id === id;
    });
    if (comentario) {
        abrirComentario(comentario);
    }
}

function cancelarComentario() {
    $('janelaComentario').close();
}

// ========================================
// Lixeira: exclusão reversível e definitiva
// ========================================


function alternarLixeira() {
    if (!salvarPendente()) {
        return;
    }
    naLixeira = !naLixeira;
    notaSelecionada = null;
    comentariosAtuais = [];
    fixada = false;
    sujo = false;
    campoConteudo.replaceChildren();
    $('titulo').value = '';
    $('pastaNota').value = '';
    $('filtro').value = '*';
    $('status').textContent = '';
    atualizarInterface();
}

// Mover a nota para a lixeira sem apagar definitivamente.
function excluirNota() {
    if (!salvarPendente()) {
        return;
    }
    const n = notaAtual();
    if (!n || !confirm('Mover esta nota para a lixeira?')) {
        return;
    }
    n.excluida = agora();
    salvarDados();
    novaNota();
}

// Restaurar ou excluir definitivamente uma nota.
function recuperar(apagar = false) {
    const n = notaAtual();
    if (!n || !n.excluida) {
        return;
    }
    if (apagar) {
        if (!confirm('Excluir definitivamente? Esta ação não pode ser desfeita.')) {
            return;
        }
        notas = notas.filter(x => x.id !== n.id);
    }
    else {
        n.excluida = null;
    }
    salvarDados();
    notaSelecionada = null;
    comentariosAtuais = [];
    fixada = false;
    campoConteudo.replaceChildren();
    $('titulo').value = '';
    $('pastaNota').value = '';
    atualizarInterface();
}

// ========================================
// Exportação e importação JSON: mesclagem sem sobrescrever notas existentes
// ========================================


// Gerar um arquivo JSON com notas e pastas.
function exportar() {
    if (!salvarPendente()) {
        return;
    }
    const blob = new Blob([JSON.stringify({ versao: 1, pastas, notas }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url;
    a.download = 'bloco-de-notas-' + agora().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Verificar a estrutura dos dados antes da importacao.
function validarImportacao(d) {
    const ns = Array.isArray(d) ? d : d?.notas, ps = Array.isArray(d) ? [] : d?.pastas || [];
    if (!Array.isArray(ns) || !Array.isArray(ps)) {
        throw Error('Formato inválido');
    }
    const dataValida = x => x == null || (typeof x === 'string' && !isNaN(Date.parse(x)));
    if (!ps.every(p => p && typeof p.id === 'string' && typeof p.nome === 'string' && p.nome.trim())) {
        throw Error('Pastas inválidas');
    }
    if (!ns.every(n => n && typeof n.titulo === 'string' && typeof n.conteudo === 'string' && [undefined, 'texto', 'html'].includes(n.formato) && [n.criada, n.editada, n.excluida].every(dataValida) && (n.comentarios === undefined || (Array.isArray(n.comentarios) && n.comentarios.every(c => c && ['id', 'trecho', 'texto', 'data'].every(k => typeof c[k] === 'string') && dataValida(c.data)))))) {
        throw Error('Notas inválidas');
    }
    return { ns, ps };
}

// Adicionar copias das notas importadas sem sobrescrever as existentes.
async function importar(arquivo) {
    if (!arquivo || !salvarPendente()) {
        return;
    }
    try {
        const { ns, ps } = validarImportacao(JSON.parse(await arquivo.text()));
        if (!confirm('Importar ' + ns.length + ' notas como cópias, mantendo as atuais?')) {
            return;
        }
        const mapa = new Map(), novasPastas = [...pastas];
        ps.forEach(p => {
            let destino = novasPastas.find(x => normalizarTexto(x.nome) === normalizarTexto(p.nome));
            if (!destino) {
                destino = { id: idNovo(), nome: p.nome };
                novasPastas.push(destino);
            }
            mapa.set(p.id, destino.id);
        });
        const novas = ns.map(d => {
            const n = new Nota({ ...d, id: idNovo(), pasta: mapa.get(d.pasta) || '', fixada: d.fixada === true });
            if (n.formato === 'html') {
                n.conteudo = limparHTML(n.conteudo, n.comentarios);
            }
            return n;
        });
        pastas = novasPastas;
        notas.push(...novas);
        if (salvarDados()) {
            alert('Importação concluída.');
        }
        atualizarPastas();
        listarNotas();
    }
    catch (e) {
        alert('Não foi possível importar: ' + e.message);
    }
    finally {
        $('arquivo').value = '';
    }
}

// ========================================
// Eventos e inicialização
// ========================================

$('nova').onclick = novaNota;
$('salvar').onclick = () => salvarNota(true);
$('excluir').onclick = excluirNota;
$('lixeira').onclick = alternarLixeira;
$('restaurar').onclick = () => recuperar();
$('apagar').onclick = () => recuperar(true);
$('pesquisaNotas').oninput = listarNotas;
$('pesquisaNotas').onkeydown = e => {
    if (e.key === 'Escape') {
        $('pesquisaNotas').value = '';
        listarNotas();
    }
};
$('limparPesquisa').onclick = () => {
    $('pesquisaNotas').value = '';
    listarNotas();
    $('pesquisaNotas').focus();
};
$('filtro').onchange = listarNotas;
$('novaPasta').onclick = () => alterarPasta('nova');
$('renomearPasta').onclick = () => alterarPasta('renomear');
$('excluirPasta').onclick = () => alterarPasta('excluir');
$('pastaNota').onchange = alterado;
$('titulo').oninput = alterado;
campoConteudo.addEventListener('input', alterado);
$('fixar').onclick = () => {
    fixada = !fixada;
    atualizarFixacao();
    alterado();
};
// Preservar a selecao ao pressionar os botoes da barra.
$('barra').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) {
        e.preventDefault();
    }
});
$('barra').addEventListener('mousedown', e => {
    if (e.target.closest('button')) {
        e.preventDefault();
    }
});
$('barra').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) {
        return;
    }
    if (b.dataset.formato) {
        formatarTexto(b.dataset.formato);
    }
    else if (b.dataset.cor) {
        destacarTexto(b.dataset.cor);
    }
    else if (b.id === 'semCor') {
        removerDestaque();
    }
    else if (b.id === 'comentar') {
        adicionarComentario();
    }
    else if (b.id === 'checklist') {
        inserirChecklist();
    }
});
$('cancelarComentario').onclick = cancelarComentario;
$('exportar').onclick = exportar;
$('importar').onclick = () => $('arquivo').click();
$('arquivo').onchange = e => importar(e.target.files[0]);
campoConteudo.addEventListener('paste', e => {
    e.preventDefault();
    const texto = e.clipboardData.getData('text/plain'), s = window.getSelection();
    if (!s?.rangeCount) {
        return;
    }
    const r = s.getRangeAt(0);
    if (!campoConteudo.contains(r.startContainer) || !campoConteudo.contains(r.endContainer)) {
        return;
    }
    r.deleteContents();
    const n = document.createElement('span');
    texto.split(/\r?\n/).forEach(function(linha, indice) {
        if (indice) n.append(document.createElement('br'));
        n.append(document.createTextNode(linha));
    });
    r.insertNode(n);
    r.setStartAfter(n);
    r.collapse(true);
    s.removeAllRanges();
    s.addRange(r);
    alterado();
});
window.addEventListener('pagehide', salvarPendente);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        salvarPendente();
    }
});
atualizarPastas();
$('filtro').value = '*';
atualizarInterface();




