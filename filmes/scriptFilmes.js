const campoBusca = document.getElementById('campoBusca');
const btnBuscar = document.getElementById('btnBuscar');
const mensagemStatus = document.getElementById('mensagemStatus');
const resultados = document.getElementById('resultados');

async function buscarFilmes() {
  const termo = campoBusca.value.trim(); 
  
  if (termo === '') {
    mensagemStatus.textContent = 'Digite o nome de um filme ou série para pesquisar.';
    resultados.innerHTML = '';
    return;
  }

  mensagemStatus.textContent = 'Buscando...';
  resultados.innerHTML = '';

  try {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(termo)}`;

    const resposta = await fetch(url);

    const dados = await resposta.json();

    if (dados.length === 0) {
      mensagemStatus.textContent = `Nenhum resultado encontrado para "${termo}".`;
      return;
    }

    mensagemStatus.textContent = `${dados.length} resultado(s) encontrado(s):`;
    exibirFilmes(dados);

  } catch (erro) {
    mensagemStatus.textContent = 'Erro ao conectar com o servidor. Verifique sua internet.';
    console.error(erro);
  }
}

function exibirFilmes(lista) {
  lista.forEach((item) => {
    const filme = item.show;

    const imagem = filme.image ? filme.image.medium : 'https://via.placeholder.com/210x295?text=Sem+Imagem';
    const ano = filme.premiered ? filme.premiered.slice(0, 4) : 'Ano desconhecido';
    const nota = filme.rating && filme.rating.average ? `⭐ ${filme.rating.average}` : 'Sem nota';
    const genero = filme.genres.length > 0 ? filme.genres.join(', ') : 'Gênero não informado';

    const cartao = document.createElement('div');
    cartao.classList.add('cartao');

    cartao.innerHTML = `
      <img src="${imagem}" alt="${filme.name}">
      <div class="cartao-info">
        <h3>${filme.name}</h3>
        <p><strong>Ano:</strong> ${ano}</p>
        <p><strong>Nota:</strong> ${nota}</p>
        <p><strong>Gênero:</strong> ${genero}</p>
      </div>
    `;

    resultados.appendChild(cartao);
  });
}

btnBuscar.addEventListener('click', buscarFilmes);

campoBusca.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') {
    buscarFilmes();
  }
});