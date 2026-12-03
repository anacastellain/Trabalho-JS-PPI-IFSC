const visor = document.getElementById('visor'); 
const botoes = document.querySelectorAll('.btn');

botoes.forEach((botao) => { 
      botao.addEventListener('click', () => {
      const valor = botao.dataset.valor; 

    if (valor) { 
      visor.value += valor; 
    }
  }); 
}); 
const btnLimpar = document.getElementById('limpar');
btnLimpar.addEventListener('click', () =>{
    visor.value = '';
});

const btnIgual = document.getElementById('igual');

btnIgual.addEventListener('click', () =>{
    try{
        if (visor.value !==''){
            visor.value = eval(visor.value); 
        }
    }
    catch (erro){
        visor.value = 'Erro';
    } 
});
const btnApagar = document.getElementById('apagar');

btnApagar.addEventListener('click', () => {
  visor.value = String(visor.value).slice(0, -1);
});