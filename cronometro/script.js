
// ========================================
// SELEÇÃO DOS ELEMENTOS DO HTML
// ========================================

const elementos = {
    visor: document.getElementById("tempo"),

    iniciar: document.getElementById("iniciar"),
    pausar: document.getElementById("pausar"),
    reiniciar: document.getElementById("reiniciar"),
    registrar: document.getElementById("registrar"),

    status: document.getElementById("status"),
    statusTexto: document.getElementById("status-texto"),

    listaVoltas: document.getElementById("lista-voltas"),
    voltasVazias: document.getElementById("voltas-vazias"),
    contadorVoltas: document.getElementById("contador-voltas"),

    quantidadeVoltas: document.getElementById("quantidade-voltas"),
    melhorVolta: document.getElementById("melhor-volta"),
    piorVolta: document.getElementById("pior-volta"),
    mediaVoltas: document.getElementById("media-voltas"),

    salvarSessao: document.getElementById("salvar-sessao"),

    listaHistorico: document.getElementById("lista-historico"),
    historicoVazio: document.getElementById("historico-vazio"),
    contadorHistorico: document.getElementById("contador-historico"),

    exportar: document.getElementById("exportar"),
    limparHistorico: document.getElementById("limpar-historico"),

    notificacao: document.getElementById("notificacao"),

    confirmacao: document.getElementById("confirmacao"),
    confirmacaoTitulo: document.getElementById("confirmacao-titulo"),
    confirmacaoMensagem: document.getElementById("confirmacao-mensagem")
};


// ========================================
// CONFIGURAÇÕES DE ARMAZENAMENTO
// ========================================

const CHAVE_HISTORICO = "cronometro_historico_v1";
const CHAVE_SESSAO = "cronometro_sessao_atual_v1";


// ========================================
// FUNÇÕES DE ARMAZENAMENTO LOCAL
// ========================================

function carregarDados(chave, valorPadrao) {

    try {

        const dados = localStorage.getItem(chave);

        return dados ? JSON.parse(dados) : valorPadrao;

    } catch (erro) {

        console.error("Erro ao carregar dados:", erro);

        return valorPadrao;
    }
}


function armazenarDados(chave, dados) {

    try {

        localStorage.setItem(chave, JSON.stringify(dados));

        return true;

    } catch (erro) {

        console.error("Erro ao salvar dados:", erro);

        mostrarNotificacao("Não foi possível salvar os dados.");

        return false;
    }
}


// ========================================
// ESTADO DO CRONÔMETRO
// ========================================

const estado = {
    tempoInicial: 0,
    tempoDecorrido: 0,
    executando: false,
    animacao: null,
    voltas: [],
    ultimaVolta: 0,
    sessaoId: crypto.randomUUID()
};


const dadosHistorico = carregarDados(CHAVE_HISTORICO, []);

let historico = Array.isArray(dadosHistorico)
    ? dadosHistorico
    : [];

let temporizadorNotificacao = null;


// ========================================
// FORMATAÇÃO DO TEMPO
// ========================================

function formatarTempo(tempo) {

    const valor = Math.max(0, Math.floor(tempo));

    const horas = Math.floor(valor / 3600000);

    const minutos = Math.floor(valor / 60000) % 60;

    const segundos = Math.floor(valor / 1000) % 60;

    const milissegundos = valor % 1000;

    return (
        String(horas).padStart(2, "0") + ":" +
        String(minutos).padStart(2, "0") + ":" +
        String(segundos).padStart(2, "0") + "." +
        String(milissegundos).padStart(3, "0")
    );
}


function formatarTempoResumido(tempo) {

    if (tempo >= 60000) {
        return formatarTempo(tempo);
    }

    return `${(tempo / 1000).toFixed(3)}s`;
}


function formatarData(data) {

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(new Date(data));
}


// ========================================
// CÁLCULO DO TEMPO ATUAL
// ========================================

function obterTempoAtual() {

    if (estado.executando) {

        return estado.tempoDecorrido +
            performance.now() -
            estado.tempoInicial;
    }

    return estado.tempoDecorrido;
}


// ========================================
// ATUALIZAÇÃO DO VISOR
// ========================================

function atualizarVisor() {

    elementos.visor.textContent =
        formatarTempo(obterTempoAtual());
}


function atualizarCronometro() {

    if (!estado.executando) {
        return;
    }

    atualizarVisor();

    estado.animacao =
        requestAnimationFrame(atualizarCronometro);
}


// ========================================
// ATUALIZAÇÃO DA INTERFACE
// ========================================

function atualizarInterface() {

    elementos.iniciar.disabled = estado.executando;

    elementos.pausar.disabled = !estado.executando;

    elementos.registrar.disabled = !estado.executando;

    elementos.reiniciar.disabled =
        !estado.executando &&
        estado.tempoDecorrido === 0 &&
        estado.voltas.length === 0;

    elementos.salvarSessao.disabled =
        estado.executando ||
        estado.tempoDecorrido === 0;

    elementos.iniciar.textContent =
        estado.tempoDecorrido > 0
            ? "Continuar"
            : "Iniciar";

    elementos.status.classList.remove(
        "executando",
        "pausado"
    );

    if (estado.executando) {

        elementos.status.classList.add("executando");

        elementos.statusTexto.textContent = "Em execução";

    } else if (estado.tempoDecorrido > 0) {

        elementos.status.classList.add("pausado");

        elementos.statusTexto.textContent = "Pausado";

    } else {

        elementos.statusTexto.textContent = "Pronto";
    }
}


// ========================================
// INICIAR OU CONTINUAR
// ========================================

function iniciarCronometro() {

    if (estado.executando) {
        return;
    }

    estado.tempoInicial = performance.now();

    estado.executando = true;

    atualizarInterface();

    atualizarCronometro();

    salvarSessaoAtual();
}


// ========================================
// PAUSAR O CRONÔMETRO
// ========================================

function pausarCronometro() {

    if (!estado.executando) {
        return;
    }

    estado.tempoDecorrido = obterTempoAtual();

    estado.executando = false;

    cancelAnimationFrame(estado.animacao);

    estado.animacao = null;

    atualizarVisor();

    atualizarInterface();

    salvarSessaoAtual();
}


// ========================================
// REINICIAR O CRONÔMETRO
// ========================================

function zerarCronometro() {

    estado.executando = false;

    cancelAnimationFrame(estado.animacao);

    estado.animacao = null;

    estado.tempoInicial = 0;

    estado.tempoDecorrido = 0;

    estado.ultimaVolta = 0;

    estado.voltas = [];

    estado.sessaoId = crypto.randomUUID();

    atualizarVisor();

    atualizarInterface();

    atualizarListaVoltas();

    atualizarEstatisticas();

    salvarSessaoAtual();
}


async function reiniciarCronometro() {

    if (obterTempoAtual() === 0 &&
        estado.voltas.length === 0) {
        return;
    }

    const confirmado = await confirmarAcao(
        "Reiniciar cronômetro",
        "O tempo e as voltas da sessão atual serão zerados. " +
        "As sessões salvas permanecerão no histórico."
    );

    if (!confirmado) {
        return;
    }

    zerarCronometro();

    mostrarNotificacao("Cronômetro reiniciado.");
}


// ========================================
// REGISTRO DE VOLTAS
// ========================================

function registrarVolta() {

    if (!estado.executando) {
        return;
    }

    const tempoTotal = obterTempoAtual();

    const tempoParcial =
        tempoTotal - estado.ultimaVolta;

    const novaVolta = {
        numero: estado.voltas.length + 1,
        parcial: tempoParcial,
        total: tempoTotal
    };

    estado.voltas.push(novaVolta);

    estado.ultimaVolta = tempoTotal;

    atualizarListaVoltas();

    atualizarEstatisticas();

    salvarSessaoAtual();

    mostrarNotificacao(
        `Volta ${novaVolta.numero} registrada.`
    );
}


// ========================================
// CÁLCULO DAS ESTATÍSTICAS
// ========================================

function calcularEstatisticas(voltas) {

    if (voltas.length === 0) {

        return {
            quantidade: 0,
            melhor: null,
            pior: null,
            media: null
        };
    }

    const tempos = voltas.map(volta => volta.parcial);

    const soma = tempos.reduce(
        (total, tempo) => total + tempo,
        0
    );

    return {
        quantidade: voltas.length,
        melhor: Math.min(...tempos),
        pior: Math.max(...tempos),
        media: soma / voltas.length
    };
}


function atualizarEstatisticas() {

    const estatisticas =
        calcularEstatisticas(estado.voltas);

    elementos.quantidadeVoltas.textContent =
        estatisticas.quantidade;

    elementos.melhorVolta.textContent =
        estatisticas.melhor === null
            ? "--"
            : formatarTempoResumido(estatisticas.melhor);

    elementos.piorVolta.textContent =
        estatisticas.pior === null
            ? "--"
            : formatarTempoResumido(estatisticas.pior);

    elementos.mediaVoltas.textContent =
        estatisticas.media === null
            ? "--"
            : formatarTempoResumido(estatisticas.media);
}


// ========================================
// CRIAÇÃO DE ELEMENTOS
// ========================================

function criarElemento(tag, classe, texto) {

    const elemento = document.createElement(tag);

    if (classe) {
        elemento.className = classe;
    }

    if (texto !== undefined) {
        elemento.textContent = texto;
    }

    return elemento;
}


// ========================================
// ATUALIZAÇÃO DA LISTA DE VOLTAS
// ========================================

function atualizarListaVoltas() {

    elementos.listaVoltas.replaceChildren();

    const quantidade = estado.voltas.length;

    elementos.voltasVazias.hidden = quantidade > 0;

    elementos.contadorVoltas.textContent =
        `${quantidade} ${quantidade === 1 ? "registro" : "registros"}`;

    const estatisticas =
        calcularEstatisticas(estado.voltas);

    const fragmento = document.createDocumentFragment();

    const voltasInvertidas = [...estado.voltas].reverse();

    voltasInvertidas.forEach(volta => {

        const item = criarElemento(
            "li",
            "registro-volta"
        );

        let identificacao = `Volta ${volta.numero}`;

        if (
            quantidade > 1 &&
            estatisticas.melhor !== estatisticas.pior
        ) {

            if (volta.parcial === estatisticas.melhor) {

                item.classList.add("volta-rapida");

                identificacao += " — Melhor";
            }

            if (volta.parcial === estatisticas.pior) {

                item.classList.add("volta-lenta");

                identificacao += " — Pior";
            }
        }

        const numero = criarElemento(
            "strong",
            "",
            identificacao
        );

        const parcial = criarElemento(
            "span",
            "tempo-parcial",
            formatarTempo(volta.parcial)
        );

        const total = criarElemento(
            "span",
            "tempo-total",
            `Total: ${formatarTempo(volta.total)}`
        );

        item.append(numero, parcial, total);

        fragmento.appendChild(item);
    });

    elementos.listaVoltas.appendChild(fragmento);
}


// ========================================
// SALVAMENTO AUTOMÁTICO DA SESSÃO ATUAL
// ========================================

function salvarSessaoAtual() {

    const dados = {
        id: estado.sessaoId,
        tempo: obterTempoAtual(),
        voltas: estado.voltas,
        ultimaVolta: estado.ultimaVolta
    };

    armazenarDados(CHAVE_SESSAO, dados);
}


// ========================================
// RECUPERAÇÃO DA SESSÃO ATUAL
// ========================================

function restaurarSessaoAtual() {

    const dados = carregarDados(CHAVE_SESSAO, null);

    if (!dados) {
        return;
    }

    estado.sessaoId =
        dados.id || crypto.randomUUID();

    estado.tempoDecorrido =
        Number.isFinite(dados.tempo)
            ? Math.max(0, dados.tempo)
            : 0;

    estado.voltas =
        Array.isArray(dados.voltas)
            ? dados.voltas
            : [];

    estado.ultimaVolta =
        Number.isFinite(dados.ultimaVolta)
            ? dados.ultimaVolta
            : 0;

    estado.executando = false;
}


// ========================================
// SALVAR SESSÃO NO HISTÓRICO
// ========================================

function salvarSessao() {

    if (estado.executando) {

        mostrarNotificacao(
            "Pause o cronômetro antes de salvar."
        );

        return;
    }

    const tempo = obterTempoAtual();

    if (tempo <= 0) {

        mostrarNotificacao("Nenhum tempo para salvar.");

        return;
    }

    const sessao = {
        id: estado.sessaoId,
        data: new Date().toISOString(),
        tempo: tempo,

        voltas: estado.voltas.map(
            volta => ({ ...volta })
        ),

        estatisticas: calcularEstatisticas(estado.voltas)
    };

    // Evita duplicar a mesma sessão no histórico.

    const novoHistorico = [
        sessao,
        ...historico.filter(
            item => item.id !== sessao.id
        )
    ];

    if (!armazenarDados(CHAVE_HISTORICO, novoHistorico)) {
        return;
    }

    historico = novoHistorico;

    atualizarHistorico();

    mostrarNotificacao("Sessão salva com sucesso.");
}


// ========================================
// EXIBIÇÃO DO HISTÓRICO
// ========================================

function atualizarHistorico() {

    elementos.listaHistorico.replaceChildren();

    elementos.historicoVazio.hidden =
        historico.length > 0;

    elementos.contadorHistorico.textContent =
        `${historico.length} ${
            historico.length === 1 ? "sessão" : "sessões"
        }`;

    elementos.exportar.disabled =
        historico.length === 0;

    elementos.limparHistorico.disabled =
        historico.length === 0;

    const fragmento = document.createDocumentFragment();

    historico.forEach(sessao => {

        const artigo = criarElemento(
            "details",
            "sessao"
        );

        const resumo = criarElemento(
            "summary",
            "",
            formatarData(sessao.data)
        );

        const tempo = criarElemento(
            "strong",
            "sessao-tempo",
            formatarTempo(sessao.tempo)
        );

        const informacoes = criarElemento(
            "div",
            "sessao-informacoes"
        );

        const estatisticas =
            calcularEstatisticas(sessao.voltas);

        informacoes.append(

            criarElemento(
                "p",
                "",
                `Voltas: ${estatisticas.quantidade}`
            ),

            criarElemento(
                "p",
                "",
                `Melhor volta: ${
                    estatisticas.melhor === null
                        ? "--"
                        : formatarTempo(estatisticas.melhor)
                }`
            ),

            criarElemento(
                "p",
                "",
                `Pior volta: ${
                    estatisticas.pior === null
                        ? "--"
                        : formatarTempo(estatisticas.pior)
                }`
            ),

            criarElemento(
                "p",
                "",
                `Média: ${
                    estatisticas.media === null
                        ? "--"
                        : formatarTempo(estatisticas.media)
                }`
            )
        );

        const lista = criarElemento(
            "ul",
            "sessao-voltas"
        );

        sessao.voltas.forEach(volta => {

            const item = criarElemento(
                "li",
                "",
                `Volta ${volta.numero} | ` +
                `Parcial: ${formatarTempo(volta.parcial)} | ` +
                `Total: ${formatarTempo(volta.total)}`
            );

            lista.appendChild(item);
        });

        const excluir = criarElemento(
            "button",
            "botao excluir-sessao",
            "Excluir sessão"
        );

        excluir.addEventListener("click", () => {
            excluirSessao(sessao.id);
        });

        artigo.append(
            resumo,
            tempo,
            informacoes,
            lista,
            excluir
        );

        fragmento.appendChild(artigo);
    });

    elementos.listaHistorico.appendChild(fragmento);
}


// ========================================
// EXCLUSÃO INDIVIDUAL DE SESSÕES
// ========================================

async function excluirSessao(id) {

    const confirmado = await confirmarAcao(
        "Excluir sessão",
        "Deseja excluir permanentemente esta sessão?"
    );

    if (!confirmado) {
        return;
    }

    const novoHistorico = historico.filter(
        sessao => sessao.id !== id
    );

    if (!armazenarDados(CHAVE_HISTORICO, novoHistorico)) {
        return;
    }

    historico = novoHistorico;

    atualizarHistorico();

    mostrarNotificacao("Sessão excluída.");
}


// ========================================
// LIMPEZA COMPLETA DO HISTÓRICO
// ========================================

async function limparHistorico() {

    if (historico.length === 0) {
        return;
    }

    const confirmado = await confirmarAcao(
        "Limpar histórico",
        "Todas as sessões salvas serão excluídas. " +
        "Essa ação não poderá ser desfeita."
    );

    if (!confirmado) {
        return;
    }

    if (!armazenarDados(CHAVE_HISTORICO, [])) {
        return;
    }

    historico = [];

    atualizarHistorico();

    mostrarNotificacao("Histórico apagado.");
}


// ========================================
// EXPORTAÇÃO DOS DADOS EM CSV
// ========================================

function escaparCSV(valor) {

    return `"${String(valor).replaceAll('"', '""')}"`;
}


function exportarCSV() {

    if (historico.length === 0) {

        mostrarNotificacao("Nenhuma sessão para exportar.");

        return;
    }

    const linhas = [
        [
            "Sessão",
            "Data",
            "Tempo da sessão",
            "Volta",
            "Tempo parcial",
            "Tempo total da volta"
        ]
    ];

    historico.forEach((sessao, indice) => {

        const dadosSessao = [
            indice + 1,
            formatarData(sessao.data),
            formatarTempo(sessao.tempo)
        ];

        if (sessao.voltas.length === 0) {

            linhas.push([
                ...dadosSessao,
                "",
                "",
                ""
            ]);

        } else {

            sessao.voltas.forEach(volta => {

                linhas.push([
                    ...dadosSessao,
                    volta.numero,
                    formatarTempo(volta.parcial),
                    formatarTempo(volta.total)
                ]);
            });
        }
    });

    const conteudo = linhas.map(
        linha => linha.map(escaparCSV).join(";")
    ).join("\r\n");

    const arquivo = new Blob(
        ["\uFEFF", conteudo],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(arquivo);

    const link = document.createElement("a");

    link.href = url;

    link.download = "historico-cronometro.csv";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

    mostrarNotificacao("Histórico exportado.");
}


// ========================================
// NOTIFICAÇÕES
// ========================================

function mostrarNotificacao(mensagem) {

    clearTimeout(temporizadorNotificacao);

    elementos.notificacao.textContent = mensagem;

    elementos.notificacao.classList.add("visivel");

    temporizadorNotificacao = setTimeout(() => {

        elementos.notificacao.classList.remove("visivel");

    }, 2500);
}


// ========================================
// JANELA DE CONFIRMAÇÃO
// ========================================

function confirmarAcao(titulo, mensagem) {

    if (elementos.confirmacao.open) {
        return Promise.resolve(false);
    }

    return new Promise(resolve => {

        elementos.confirmacaoTitulo.textContent = titulo;

        elementos.confirmacaoMensagem.textContent = mensagem;

        elementos.confirmacao.returnValue = "cancelar";

        elementos.confirmacao.addEventListener(
            "close",
            () => {

                resolve(
                    elementos.confirmacao.returnValue ===
                    "confirmar"
                );
            },
            { once: true }
        );

        elementos.confirmacao.showModal();
    });
}


// ========================================
// ATALHOS DO TECLADO
// ========================================

document.addEventListener("keydown", evento => {

    if (
        evento.repeat ||
        evento.ctrlKey ||
        evento.altKey ||
        evento.metaKey ||
        elementos.confirmacao.open
    ) {
        return;
    }

    const alvo = evento.target;

    if (
        alvo instanceof HTMLElement &&
        (
            alvo.matches("input, textarea, select, button, summary, a") ||
            alvo.isContentEditable
        )
    ) {
        return;
    }

    const tecla = evento.key.toLowerCase();

    switch (tecla) {

        case " ":

            evento.preventDefault();

            if (estado.executando) {
                pausarCronometro();
            } else {
                iniciarCronometro();
            }

            break;

        case "v":

            registrarVolta();

            break;

        case "r":

            reiniciarCronometro();

            break;

        case "s":

            salvarSessao();

            break;
    }
});


// ========================================
// EVENTOS DOS BOTÕES
// ========================================

elementos.iniciar.addEventListener(
    "click",
    iniciarCronometro
);

elementos.pausar.addEventListener(
    "click",
    pausarCronometro
);

elementos.reiniciar.addEventListener(
    "click",
    reiniciarCronometro
);

elementos.registrar.addEventListener(
    "click",
    registrarVolta
);

elementos.salvarSessao.addEventListener(
    "click",
    salvarSessao
);

elementos.exportar.addEventListener(
    "click",
    exportarCSV
);

elementos.limparHistorico.addEventListener(
    "click",
    limparHistorico
);


// ========================================
// SALVAMENTO AUTOMÁTICO PERIÓDICO
// ========================================

setInterval(() => {

    if (estado.executando) {
        salvarSessaoAtual();
    }

}, 1000);


// Salva quando a página perde visibilidade.

document.addEventListener("visibilitychange", () => {

    if (document.visibilityState === "hidden") {
        salvarSessaoAtual();
    }
});


// Salva antes de sair da página.

window.addEventListener(
    "pagehide",
    salvarSessaoAtual
);


// ========================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ========================================

function inicializar() {

    restaurarSessaoAtual();

    atualizarVisor();

    atualizarInterface();

    atualizarListaVoltas();

    atualizarEstatisticas();

    atualizarHistorico();
}


inicializar();
