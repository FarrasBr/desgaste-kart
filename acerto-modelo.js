/* Modelo do acerto: espelha, linha por linha, o arquivo "Acerto - YYYY_MM_DD - Kart.md".
   Esta lista é a ÚNICA fonte da tela de Acerto e do .md exportado.
   Se o modelo mudar, altere só aqui.

   Tipos de linha:
     L("texto")                       -> linha fixa, copiada como está (títulos, notas, grupos)
     B                                -> linha em branco
     F(chave, rótulo, recuo, padrão)  -> campo:  "<recuo>- Rótulo: valor"
     F(..., { semMarcador: true })    -> campo sem "- " no início:  "Rótulo: valor"
     F(..., { tipo: "onoff" })        -> campo com botão ON / OFF em vez de texto (vazio se nenhum marcado)
     F(..., { tipo: "onoff-texto" })  -> botão ON / OFF e também um campo de texto (ex.: "Nylon")
     F(..., { obs: "mm" })            -> observação ou unidade do modelo, o "_(mm)_" do arquivo
     F(..., { posicoes: 5 })          -> seleção de 1 a 5; grava "3" e exporta "Posição 3"
     F(..., { fonte: "motores" })     -> escolhe entre os motores ativos da aba Motores
     Campo de texto cujo rótulo é igual a uma Classe de Equipamentos (ex.: "Corneta")
     vira uma seleção com os itens dessa classe, sem precisar mudar este arquivo.
     F(..., { un: "mm" })             -> unidade: digitar 95 grava "95" e mostra/exporta "95mm".
                                         Campo com unidade só aceita número (pode começar com "~").
     F(..., { neg: true })            -> número que pode ser negativo (teclado com sinal de menos)
     F(..., { unAntigas: ["x"] })     -> unidades usadas em arquivos antigos, para importar sem erro
     F(..., { colado: true })         -> no arquivo em branco a observação vem sem espaço: "Rótulo:_(cm)_"
     F(..., { antigos: [[...]] })     -> caminho do campo em modelos antigos, para importar arquivos velhos

   A chave identifica o campo nos dados salvos. Não mude a chave de um campo
   já usado, senão os registros antigos perdem esse valor (mude só o rótulo). */
(function () {
  "use strict";
  function L(text) { return { t: "line", text: text }; }
  var B = { t: "blank" };
  function F(key, label, indent, def, opts) {
    opts = opts || {};
    return {
      t: "field",
      key: key,
      label: label,
      indent: indent || 0,
      def: def == null ? "" : def,
      bullet: !opts.semMarcador,
      tipo: opts.posicoes ? "posicao" : opts.tipo || "texto",
      posicoes: opts.posicoes || 0,
      obs: opts.obs || "",
      un: opts.un || "",
      fonte: opts.fonte || "",
      neg: !!opts.neg,
      unAntigas: opts.unAntigas || [],
      colado: !!opts.colado,
      antigos: opts.antigos || [],
    };
  }

  /* Karts (sub-abas do Acerto). Cada kart tem o seu acerto e o seu log.
     Não mude o "id" de um kart já usado; o "nome" pode mudar à vontade.
     "arquivo" é o nome usado no .md exportado: "Acerto - AAAA_MM_DD - Praga.md". */
  window.KARTS = [
    { id: "praga-2026", nome: "Praga 2026 (#95)", arquivo: "Praga" },
    { id: "mega-2011", nome: "Mega 2011 (#95)", arquivo: "MEGA" },
  ];

  window.ACERTO_MODELO = [
    L("# Chassi"),
    B,
    L("## Geometria de direção"),
    B,
    F("geometria.rodas", "Rodas"),
    B,
    L("### Dianteira"),
    B,
    F("chassi.barra_torcao", "Barra de torção", 0, "", {
      tipo: "onoff-texto",
      obs: "Modelo - ON/OFF",
      antigos: [["Chassi", "Barra de torção"]],
    }),
    L("- Altura:"),
    F("dianteira.altura.cima", "Cima", 2, "", { obs: "Arruela(s)", un: "Arruela(s)" }),
    F("dianteira.altura.baixo", "Baixo", 2, "", { obs: "Arruela(s)", un: "Arruela(s)" }),
    B,
    L("- Direita:"),
    F("dianteira.direita.camber", "Cambagem (Camber)", 2, "", { obs: "mm", un: "mm", neg: true }),
    F("dianteira.direita.toe", "Convergência (TOE)", 2, "", { obs: "mm", un: "mm", neg: true }),
    F("dianteira.direita.caster", "Caster", 2),
    F("dianteira.direita.bitola", "Bitola", 2, "", { obs: "Arruela(s)", un: "Arruela(s)", unAntigas: ["arruelas"] }),
    L("- Esquerda:"),
    F("dianteira.esquerda.camber", "Cambagem (Camber)", 2, "", { obs: "mm", un: "mm", neg: true }),
    F("dianteira.esquerda.toe", "Convergência (TOE)", 2, "", { obs: "mm", un: "mm", neg: true }),
    F("dianteira.esquerda.caster", "Caster", 2),
    F("dianteira.esquerda.bitola", "Bitola", 2, "", { obs: "Arruela(s)", un: "Arruela(s)", unAntigas: ["arruelas"] }),
    L("- Ackermann:"),
    F("dianteira.ackermann.manga", "Manga", 2, "", { obs: "Posição de 1 a 5", posicoes: 5 }),
    F("dianteira.ackermann.coluna", "Coluna", 2, "", { obs: "Posição de 1 a 5", posicoes: 5 }),
    B,
    L("### Traseira"),
    B,
    F("traseira.bitola", "Bitola", 0, "", { obs: "cm", un: "cm" }),
    F("traseira.eixo", "Eixo"),
    F("traseira.altura", "Altura", 0, "", { obs: "Posição de 1 a 3", posicoes: 3 }),
    B,
    L("## Banco"),
    B,
    F("banco.modelo", "Banco", 0, "", { antigos: [["Chassi", "Banco", "Modelo"]] }),
    B,
    F("banco.inclinacao", "Inclinação", 0, "", { obs: "°", un: "°" }),
    L("- Orelha esquerda:"),
    F("banco.orelha_esquerda.horizontal", "Horizontal", 2, "", { obs: "cm", un: "cm" }),
    F("banco.orelha_esquerda.vertical", "Vertical", 2, "", { obs: "cm", un: "cm", colado: true }),
    L("- Orelha direita:"),
    F("banco.orelha_direita.horizontal", "Horizontal", 2, "", { obs: "cm", un: "cm" }),
    F("banco.orelha_direita.vertical", "Vertical", 2, "", { obs: "cm", un: "cm" }),
    L("- Centro superior (costas):"),
    F("banco.centro_superior.horizontal", "Horizontal", 2, "", { obs: "cm", un: "cm" }),
    F("banco.centro_superior.vertical", "Vertical", 2, "", { obs: "cm", un: "cm" }),
    L("- Base (Altura):"),
    F("banco.base.horizontal", "Horizontal", 2, "", {
      obs: "cm",
      un: "cm",
      antigos: [["Chassi", "Banco", "Base (fundo)", "Horizontal"]],
    }),
    B,
    L('> Para mais informações, verificar: _"Estudo banco.pdf"_'),
    B,
    L("## Lastro:"),
    B,
    F("lastro.conjunto_1", "Conjunto 1", 0, "", { tipo: "onoff", obs: "ON/OFF" }),
    F("lastro.conjunto_2", "Conjunto 2", 0, "", { tipo: "onoff", obs: "ON/OFF" }),
    F("lastro.conjunto_3", "Conjunto 3", 0, "", { tipo: "onoff", obs: "ON/OFF" }),
    F("lastro.conjunto_4", "Conjunto 4", 0, "", { tipo: "onoff", obs: "ON/OFF" }),
    F("lastro.conjunto_5", "Conjunto 5", 0, "", { tipo: "onoff", obs: "ON/OFF" }),
    B,
    L("# Motor"),
    B,
    F("motor.id", "ID", 0, "Honda GX390 (01)", { semMarcador: true, fonte: "motores" }),
    B,
    F("motor.carburador", "Carburador"),
    F("motor.vela", "Vela"),
    F("motor.gasolina", "Gasolina"),
    F("motor.coroa", "Coroa"),
    F("motor.corneta", "Corneta"),
    F("motor.cachimbo", "Cachimbo"),
  ];
})();
