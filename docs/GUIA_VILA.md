# Guia da Vila

> **⚠ A Vila é um projeto separado**, não faz parte da plataforma de
> agendamento deste repositório. Este guia e o código correspondente estão aqui
> por engano — veja [`A_VILA_MIGRAR.md`](./A_VILA_MIGRAR.md) para levá-los ao
> projeto certo.

Como o controle financeiro vira uma vila, o que cada construção significa e
por que ela muda de aparência.

---

## A ideia

Planilha exige leitura. Uma vila exige um olhar.

O objetivo é que, em dois segundos, dê para saber como está o mês — antes de
ler qualquer número. Se o céu está aberto, está tudo bem. Se tem um prédio
pegando fogo, o problema está ali, e é ali que se clica.

Os números continuam existindo: o botão **Painel tradicional** troca a cena
pela tabela em um clique. As duas leituras saem da mesma função
(`computeVillageState`), então não têm como divergir.

---

## O clima da vila

O céu resume o mês inteiro.

| Estado | Quando acontece | O que se vê |
| --- | --- | --- |
| **Economia próspera** | Orçamento abaixo de 80% **e** pelo menos uma meta ativa | Sol, céu azul, árvores floridas, moradores circulando, moinho girando |
| **Alerta amarelo** | Orçamento entre 80% e 100%, ou nenhuma meta ativa | Céu nublado, construções em obras, vila sem movimento |
| **Crise** | Orçamento estourado, ou qualquer categoria acima do teto | Tempestade, chuva, e raio sobre o prédio da categoria que estourou |

Duas escolhas de projeto que valem explicação:

**Gastar pouco não basta para prosperar.** Uma vila sem obra nenhuma fica em
alerta mesmo com as contas em dia. Guardar dinheiro sem objetivo é uma vila
parada, não uma vila próspera — e o conselheiro cobra isso.

**Uma categoria estourada já é crise.** Mesmo que o total do mês esteja
confortável. Um mês em que a taverna gastou o triplo e a moradia compensou não
é um mês saudável: é um problema escondido atrás de uma média. A Vila existe
justamente para não deixar isso passar.

---

## As construções

Cada categoria de gasto acende um edifício.

| Categoria | Construção | Como se comporta |
| --- | --- | --- |
| Moradia | **Castelo** | O maior da vila, à esquerda. Bandeira hasteada enquanto está em dia |
| Alimentação | **Moinho e feira** | Pás girando; ao lado, a barraca de abastecimento |
| Lazer | **Taverna e praça** | Fumaça na chaminé quando o mês está tranquilo |
| Transporte | **Estábulo** | Casa menor, ao fundo |
| Saúde | **Boticário** | Casa menor, ao fundo |
| Educação | **Biblioteca** | Casa menor, ao fundo |
| Investimentos | **Mina de ouro** | Cresce com o progresso das metas — a única que premia acumular |
| Outros | **Armazém** | Casa menor, ao fundo |

### Os três estados de um edifício

- **Inteiro** — abaixo de 80% do teto. Cores vivas, detalhes ligados.
- **Em obras** — entre 80% e 100%. Andaimes de madeira em volta. Ainda dá tempo.
- **Em chamas** — acima de 100%. Nuvem escura, raio e fogo na base. Só naquele
  prédio: o incêndio é localizado, e os vizinhos continuam de pé.

Investimento não é gasto: aportes não contam para o teto e não põem fogo em
nada. Eles alimentam a mina.

### A mina de ouro

A pilha de ouro dentro da mina cresce conforme o progresso médio das metas
ativas. Meta em 40% é uma pilha média; meta em 90% é uma pilha que quase toca o
teto da mina. É o único elemento da cena que responde a acumular, não a gastar.

---

## A nota de saúde

O número de 0 a 100 no canto da cena.

| Componente | Peso | Como é calculado |
| --- | --- | --- |
| Orçamento | 50 | Nota cheia dentro do teto, caindo a zero conforme o estouro cresce |
| Categorias íntegras | 30 | Proporção de categorias que não estouraram |
| Metas | 20 | Progresso médio das metas ativas |

O componente de orçamento olha o **pior** entre o total do mês e a categoria
mais apertada. Sem isso, uma taverna a 180% ficaria escondida atrás de um total
confortável — exatamente o que a Vila existe para evitar.

Ficar dentro do planejado vale nota cheia. Orçamento é para ser usado, não para
ser evitado: quem orçou R$ 900 de mercado e gastou R$ 850 fez o certo, e a nota
precisa dizer isso.

---

## Meu Dinheiro vs. Nossa Casa

Dois espaços, a mesma vila.

**Meu Dinheiro** é individual: uma pessoa, um orçamento, metas próprias.

**Nossa Casa** é do casal. Cada membro tem uma participação (por padrão
proporcional à renda) e cada lançamento registra quem pagou. Isso abre o
**Acerto de contas**, no painel tradicional:

- quanto cada um pagou no mês;
- quanto cada um deveria ter pago, pela participação combinada;
- a diferença — quem está no positivo tem a receber.

O acerto sempre fecha em zero. Se Ana está com +R$ 1.044,25, Bruno está com
−R$ 1.044,25, e a conversa do fim do mês tem um número em vez de uma
impressão.

Trocar de espaço troca a vila inteira: os edifícios passam a refletir o
orçamento da casa, e o conselheiro passa a falar da casa.

---

## O conselheiro

Abaixo da cena, um diagnóstico em português com números concretos:

> **Taverna e praça em chamas**
> Taverna e praça gastou 102% a mais que o combinado neste mês — R$ 1.415,00
> contra um teto de R$ 700,00. Aconselho segurar novos gastos aqui até virar o
> mês.

Hoje esse texto é montado por regras (`src/lib/ai/advisor.ts`) a partir dos
números reais do espaço. Não há chamada de rede nem chave de API.

O ponto é o formato: `src/lib/ai/types.ts` define `VillageInsight`,
`BudgetWarning` e `AutoCategorizationSuggestion`. Trocar as regras por um modelo
de linguagem é reimplementar as funções devolvendo os mesmos tipos — nenhuma
tela muda.

O conselheiro também **projeta**: se no dia 20 a categoria já consumiu 80% do
teto, ele avisa que o mês fecha em 124% mantido o ritmo, antes de o estouro
acontecer.

### Sugestão de categoria

Ao digitar a descrição de um lançamento, a categoria é sugerida por
palavra-chave ("Uber" → Transporte, "iFood" → Lazer). A sugestão aparece como
atalho e some assim que a pessoa escolhe manualmente — quem lança tem sempre a
palavra final.

---

## Roteiro de testes

Com o app rodando (`npm run dev`), abra `/vila`:

1. **Alerta amarelo** — o espaço *Meu Dinheiro* já vem assim. Repare nos
   andaimes no castelo (93% do teto) e na biblioteca (95%).
2. **Crise** — troque para *Nossa Casa*. A taverna está em 202%: nuvem, raio e
   fogo só nela. O resto da vila segue de pé, apenas escurecido pela tempestade.
3. **Clique num edifício** — abre o painel com gasto, teto e quanto falta.
4. **Prosperidade** — em *Meu Dinheiro*, lance uma receita alta ou aumente os
   tetos em Orçamento; o céu abre, aparecem moradores e o moinho volta a girar.
5. **Sugestão de categoria** — clique em *Lançamento* e digite "Uber para o
   aeroporto". A categoria muda sozinha para Transporte.
6. **Acerto de contas** — em *Nossa Casa*, vá ao painel tradicional e confira
   que os saldos de Ana e Bruno somam zero.
7. **Restaurar** — o link no rodapé repõe os dados de exemplo.

Os testes automatizados do motor estão em `src/lib/finance/health.test.ts` e
`src/lib/ai/advisor.test.ts` (`npm test`).

---

## Backlog

Modelado, não implementado:

- **Expansão de território** — a vila ganha área conforme o patrimônio cresce,
  em vez de só ficar mais bonita.
- **Eventos climáticos sazonais** — dezembro com neve e gastos de fim de ano,
  janeiro com IPTU e matrícula.
- **Pets e moradores** — cada meta concluída deixa um morador permanente.
- **Histórico navegável** — percorrer meses anteriores e ver a vila evoluir.
- **Vila compartilhada em tempo real** — hoje cada navegador tem a sua; para o
  casal ver a mesma vila dos dois lados é preciso persistir no servidor.
- **Metas com prazo** — o campo `deadline` já existe no modelo e ainda não é
  usado na cena; a ideia é a obra mostrar atraso.
