
class Nota {
    constructor(titulo, conteudo) {
        this.titulo = titulo;
        this.conteudo = conteudo;
    }
}

let notas = JSON.parse(localStorage.getItem("notas") || "[]")
    .map(function(nota) {
        return new Nota(nota.titulo, nota.conteudo);
    });
let notaSelecionada = -1;

const campoTitulo = document.getElementById("titulo");
const campoConteudo = document.getElementById("conteudo");
const listaNotas = document.getElementById("listaNotas");

function salvarDados() {
    localStorage.setItem("notas", JSON.stringify(notas));
}

function listarNotas() {
    listaNotas.innerHTML = "";

    notas.forEach(function(nota, indice) {
        const item = document.createElement("li");

        item.textContent = nota.titulo;

        item.onclick = function() {
            abrirNota(indice);
        };

        listaNotas.appendChild(item);
    });
}

function novaNota() {
    notaSelecionada = -1;

    campoTitulo.value = "";
    campoConteudo.value = "";

    campoTitulo.focus();
}

function salvarNota() {
    const titulo = campoTitulo.value.trim();
    const conteudo = campoConteudo.value.trim();

    if (titulo === "" || conteudo === "") {
        alert("Preencha o título e o conteúdo da nota.");
        return;
    }

    const nota = new Nota(titulo, conteudo);

    if (notaSelecionada === -1) {
        notas.push(nota);
    } else {
        notas[notaSelecionada] = nota;
    }

    salvarDados();
    listarNotas();
    novaNota();
}

listarNotas();

function abrirNota(indice) {
    notaSelecionada = indice;

    campoTitulo.value = notas[indice].titulo;
    campoConteudo.value = notas[indice].conteudo;
}

function excluirNota() {
    if (notaSelecionada === -1) {
        alert("Selecione uma nota para excluir.");
        return;
    }

    const confirmacao = confirm("Deseja realmente excluir esta nota?");

    if (confirmacao) {
        notas.splice(notaSelecionada, 1);

        salvarDados();
        listarNotas();
        novaNota();
    }
}
