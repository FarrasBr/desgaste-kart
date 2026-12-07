/* Módulo de Acerto do Kart: acerto de cada kart, log de alterações, importação e o .md no formato do modelo. */
(function () {
  "use strict";
  var KEY = "kart-app3:acerto";
  var KARTS = window.KARTS;
  var K0 = KARTS[0].id;
  var MODELO = window.ACERTO_MODELO;
  var CAMPOS = MODELO.filter(function (l) { return l.t === "field"; });
  var CAMPO = {};
  CAMPOS.forEach(function (f) { CAMPO[f.key] = f; });
  /* Unidades: o valor é guardado como foi digitado ("95") e a unidade do modelo
     aparece ao mostrar e exportar ("95cm"). Só vale para valores numéricos;
     textos como "_(desconhecido)_" ou "95cm" já digitado ficam como estão. */
  var NUMERO = "[~≈]?\\s*[-+]?\\d+(?:[.,]\\d+)?";
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function comMedida(f, v) {
    if (v == null || v === "" || !f || !f.un) return v;
    var s = String(v).trim();
    if (!new RegExp("^" + NUMERO + "$").test(s)) return v;
    return s + (f.un.length > 2 ? " " : "") + f.un;
  }
  // Posição: grava "3" e mostra/exporta "Posição 3"
  function comUnidade(f, v) {
    if (f && f.posicoes && v != null && /^\d+$/.test(String(v).trim())) return "Posição " + String(v).trim();
    return comMedida(f, v);
  }
  // "95cm" vindo de um arquivo volta a ser "95"; "Posição 3" volta a ser "3"
  function semUnidade(f, v) {
    if (v && f && f.posicoes) {
      var p = /^posi[cç][aã]o\s*(\d+)$/i.exec(String(v).trim());
      return p ? p[1] : v;
    }
    if (!v || !f || !f.un) return v;
    var uns = [f.un].concat(f.unAntigas || []);
    for (var i = 0; i < uns.length; i++) {
      var m = new RegExp("^(" + NUMERO + ")\\s*" + escRe(uns[i]) + "$", "i").exec(String(v).trim());
      if (m) return m[1];
    }
    return v;
  }
  // campo com unidade só aceita número (pode começar com "~")
  function numeroValido(v) { return v == null || v === "" || new RegExp("^" + NUMERO + "$").test(String(v).trim()); }
  /* Barra de torção (ON/OFF + texto): o modelo e o estado ficam juntos,
     "Nylon - OFF", como no "_(Modelo - ON/OFF)_" do arquivo. Escolher ON/OFF não apaga o texto. */
  function separarOnOff(v) {
    var s = v == null ? "" : String(v).trim();
    var m = /^(.*?)(?:\s*-\s*|\s+|^)(ON|OFF)$/i.exec(s);
    return m ? { texto: m[1].trim(), estado: m[2].toUpperCase() } : { texto: s, estado: "" };
  }
  function juntarOnOff(texto, estado) {
    texto = String(texto || "").trim();
    var v = texto && estado ? texto + " - " + estado : texto || estado;
    return v || null;
  }
  // a dica do campo é a observação sem a unidade: "cm - Até o tanque" -> "Até o tanque"
  function dicaDe(f) {
    var o = f.obs || "";
    if (f.un && o.toLowerCase() === f.un.toLowerCase()) return "";
    if (f.un && o.toLowerCase().indexOf(f.un.toLowerCase() + " - ") === 0) return o.slice(f.un.length + 3);
    return o;
  }
  function limparArquivo(s) {
    return String(s || "").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
  }
  function cleanKart(k) {
    if (!k || !k.id || !String(k.nome || "").trim()) return null;
    var nome = String(k.nome).trim().slice(0, 40);
    return { id: String(k.id), nome: nome, arquivo: limparArquivo(k.arquivo || nome) || "Kart", aposentado: !!k.aposentado };
  }
  (function () {
    var base = KARTS.map(cleanKart).filter(Boolean);
    KARTS.length = 0;
    base.forEach(function (k) { KARTS.push(k); });
  })();
  function kartsAtivos() { return KARTS.filter(function (k) { return !k.aposentado; }); }
  var state = { karts: KARTS, drafts: {}, pending: {}, origemPendente: {}, dataPendente: {}, acertoLog: [], kartAtivo: K0 };
  var impPend = null;
  var resetFlag = {};
  var api = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isKart(id) { return KARTS.some(function (k) { return k.id === id; }); }
  function kartNome(id) {
    var k = KARTS.filter(function (x) { return x.id === id; })[0];
    return k ? k.nome : id ? String(id) : "Kart não informado";
  }
  function toast(t) { if (window.KartApp) window.KartApp.toast(t); }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

        /* ---------- datas ---------- */
        function toLocalInput(d) {
          return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
        }
        // "2026-11-17T14:32" (hora local) -> "2026-11-17T14:32:00-03:00"
        function localInputToIso(v) {
          var d = new Date(v);
          if (isNaN(d)) return null;
          var off = -d.getTimezoneOffset();
          var sign = off >= 0 ? "+" : "-";
          off = Math.abs(off);
          return toLocalInput(d) + ":00" + sign + pad(Math.floor(off / 60)) + ":" + pad(off % 60);
        }
        // agora, com segundos: "2026-11-17T21:43:07-03:00"
        function nowIso() {
          var d = new Date(), iso = localInputToIso(toLocalInput(d));
          return iso.slice(0, 17) + pad(d.getSeconds()) + iso.slice(19);
        }
        function fmtDateTime(iso) {
          var d = new Date(iso);
          if (isNaN(d)) return String(iso);
          return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
        }
        // "Acerto - 2026_11_21 (14_30) - Praga.md": com o horário, para vários acertos no mesmo dia
        function mdName(kart, iso) {
          var k = KARTS.filter(function (x) { return x.id === kart; })[0];
          var nome = k ? k.arquivo : kart ? String(kart).replace(/[\\/:*?"<>|]/g, "") : "";
          var d = new Date(iso);
          var quando = isNaN(d)
            ? String(iso).slice(0, 10).replace(/-/g, "_")
            : toLocalInput(d).replace(/-/g, "_").replace(/T(\d{2}):(\d{2})/, " ($1_$2)");
          return "Acerto - " + quando + (nome ? " - " + nome : "") + ".md";
        }
        function hoje() { return nowIso().slice(0, 10); }
        function fmtDia(key) { return key.slice(8, 10) + "/" + key.slice(5, 7) + "/" + key.slice(0, 4); }

        /* ---------- acerto ---------- */
        function acertoPadrao() {
          var a = {};
          CAMPOS.forEach(function (f) { a[f.key] = f.def === "" ? null : f.def; });
          return a;
        }
        function cleanAcerto(src, fill) {
          var a = {};
          src = src && typeof src === "object" ? src : {};
          var alt = src["dianteira.altura"];
          if (alt != null && !("dianteira.altura.cima" in src) && !("dianteira.altura.baixo" in src)) {
            var mA = /^\s*([~≈]?\s*\d+(?:[.,]\d+)?)\s*\/\s*([~≈]?\s*\d+(?:[.,]\d+)?)\s*$/.exec(String(alt));
            if (mA) src = Object.assign({}, src, { "dianteira.altura.cima": mA[1], "dianteira.altura.baixo": mA[2] });
          }
          CAMPOS.forEach(function (f) {
            if (Object.prototype.hasOwnProperty.call(src, f.key)) {
              var v = src[f.key];
              a[f.key] = v == null || String(v).trim() === "" ? null : semUnidade(f, String(v).trim());
            } else {
              a[f.key] = fill ? fill[f.key] : null;
            }
          });
          // mantém valores de campos que saíram do modelo, para não perder dados
          Object.keys(src).forEach(function (k) { if (!(k in a)) a[k] = src[k]; });
          return a;
        }
        function diffAcerto(de, para) {
          var muds = [];
          CAMPOS.forEach(function (f) {
            var a = de[f.key] == null ? null : String(de[f.key]).trim();
            var b = para[f.key] == null ? null : String(para[f.key]).trim();
            if (a !== b) muds.push({ key: f.key, de: a, para: b });
          });
          return muds;
        }
        function isDirty(k) { return !!state.pending[k] && diffAcerto(state.drafts[k], state.pending[k]).length > 0; }
        // acerto mostrado na aba Acerto
        function viewAcerto() {
          return state.pending[state.kartAtivo] || state.drafts[state.kartAtivo];
        }
        // acerto que recebe o que é digitado (cria a edição pendente na primeira mudança)
        function workAcerto() {
          var k = state.kartAtivo;
          if (!state.pending[k]) state.pending[k] = cleanAcerto(state.drafts[k]);
          return state.pending[k];
        }
        function afterAcertoInput() {
          var k = state.kartAtivo;
          if (state.pending[k] && !isDirty(k)) {
            delete state.pending[k];
            delete state.origemPendente[k];
            delete state.dataPendente[k];
          }
          persist();
          renderSaveState();
        }

        // Gera o .md no mesmo formato do "Acerto - BASE.md"
        function acertoMd(acerto) {
          return MODELO.map(function (l) {
            if (l.t === "blank") return "";
            if (l.t === "line") return l.text;
            var v = acerto[l.key];
            // campo vazio sai com a observação do modelo, igual ao arquivo em branco
            var resto = v != null && v !== "" ? " " + comUnidade(l, v) : l.obs ? (l.colado ? "" : " ") + "_(" + l.obs + ")_" : "";
            return " ".repeat(l.indent) + (l.bullet ? "- " : "") + l.label + ":" + resto;
          }).join("\r\n") + "\r\n"; // os arquivos de acerto usam quebra de linha do Windows
        }

                function cleanLogEntry(e) {
          if (!e || typeof e !== "object" || !e.ts || isNaN(new Date(e.ts)) || !e.acerto) return null;
          return {
            id: e.id ? String(e.id) : uid(),
            ts: String(e.ts),
            kart: e.kart ? String(e.kart) : K0,
            tipo: e.tipo === "redefinir" || e.tipo === "importado" ? e.tipo : "alteracao",
            arquivo: e.arquivo ? String(e.arquivo) : null,
            mudancas: (Array.isArray(e.mudancas) ? e.mudancas : []).filter(function (m) { return m && m.key; }).map(function (m) {
              return { key: String(m.key), de: m.de == null ? null : String(m.de), para: m.para == null ? null : String(m.para) };
            }),
            acerto: cleanAcerto(e.acerto),
          };
        }
                // mais recente primeiro; no empate, o gravado por último vem primeiro
        function logSorted(kart) {
          return state.acertoLog
            .map(function (e, i) { return { e: e, i: i }; })
            .filter(function (x) { return !kart || x.e.kart === kart; })
            .sort(function (a, b) { return new Date(b.e.ts) - new Date(a.e.ts) || b.i - a.i; })
            .map(function (x) { return x.e; });
        }
        
  function load() {
    var d = null, pad0 = acertoPadrao();
    try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (d && typeof d === "object") {
      if (Array.isArray(d.karts)) {
        var lista = d.karts.map(cleanKart).filter(Boolean);
        if (lista.some(function (k) { return !k.aposentado; })) {
          KARTS.length = 0;
          lista.forEach(function (k) { KARTS.push(k); });
        }
      }
      if (Array.isArray(d.acertoLog)) state.acertoLog = d.acertoLog.map(cleanLogEntry).filter(Boolean);
      if (isKart(d.kartAtivo)) state.kartAtivo = d.kartAtivo;
      KARTS.forEach(function (k) {
        if (d.drafts && d.drafts[k.id]) state.drafts[k.id] = cleanAcerto(d.drafts[k.id], pad0);
        if (d.pending && d.pending[k.id]) {
          state.pending[k.id] = cleanAcerto(d.pending[k.id], pad0);
          if (d.origemPendente && typeof d.origemPendente[k.id] === "string") state.origemPendente[k.id] = d.origemPendente[k.id];
          if (d.dataPendente && typeof d.dataPendente[k.id] === "string") state.dataPendente[k.id] = d.dataPendente[k.id];
        }
      });
    }
    KARTS.forEach(function (k) {
      if (state.drafts[k.id]) return;
      var last = logSorted(k.id)[0];
      state.drafts[k.id] = last ? cleanAcerto(last.acerto) : acertoPadrao();
    });
    garantirAtivo();
  }
  function garantirAtivo() {
    if (!kartsAtivos().some(function (k) { return k.id === state.kartAtivo; })) state.kartAtivo = kartsAtivos()[0].id;
  }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      toast("Não foi possível salvar neste aparelho.");
      return false;
    }
  }

        /* ---------- tela Acerto: árvore recolhível montada a partir do modelo ----------
           Níveis iguais aos do .md:  # (1) > ## (2) > ### (3) > item "- Grupo:" (4) > campos recuados */
        var TREE = (function () {
          var root = { lv: 0, kids: [], path: "" };
          var stack = [root];
          var paths = {}; // chave do campo -> "Dianteira › Direita › Bitola"
          function top() { return stack[stack.length - 1]; }
          function popTo(lv) { while (top().lv >= lv) stack.pop(); }
          function names() { return stack.slice(1).map(function (n) { return n.title; }); }
          MODELO.forEach(function (l) {
            if (l.t === "blank") return;
            if (l.t === "line") {
              var t = l.text, m = /^(#{1,3}) (.*)$/.exec(t), node;
              if (m) {
                popTo(m[1].length);
                node = { lv: m[1].length, title: m[2].replace(/:$/, ""), kids: [] };
              } else if (/^- /.test(t)) {
                popTo(4);
                node = { lv: 4, title: t.slice(2).replace(/:$/, ""), kids: [] };
              } else {
                if (top().lv === 4) stack.pop();
                top().kids.push({ note: t.replace(/^>\s*/, "").replace(/_/g, "") });
                return;
              }
              node.path = top().path + "/" + node.title;
              top().kids.push(node);
              stack.push(node);
              return;
            }
            if (!l.indent && top().lv === 4) stack.pop();
            paths[l.key] = names().slice(1).concat(l.label).join(" › ");
            top().kids.push({ field: l });
          });
          return { root: root, paths: paths };
        })();
        var openSet = {}; // quais níveis estão abertos (só nesta sessão)

        function renderKartTabs() {
          var cur = state.kartAtivo;
          $("a-karts").innerHTML = kartsAtivos().map(function (k) {
            return '<button type="button" role="tab" data-akart="' + esc(k.id) + '" aria-selected="' + (k.id === cur ? "true" : "false") + '"' +
              (isDirty(k.id) ? ' class="dirty"' : "") + ">" + esc(k.nome) + "</button>";
          }).join("");
        }
        /* Opções vindas do Estoque: um campo de texto cujo rótulo é igual a uma Classe de
           Equipamentos (ex.: "Corneta", "Roda" para "Rodas") vira uma seleção com os itens dela.
           O ID do motor usa os motores ativos da aba Motores. Sempre há "Outro (digitar)…". */
        function semPlural(s) { return s.length > 3 && /s$/.test(s) ? s.slice(0, -1) : s; }
        function opcoesDe(f) {
          if (!api.fonte || (f.tipo !== "texto" && f.tipo !== "onoff-texto") || f.un) return null;
          var src = api.fonte();
          if (f.fonte === "motores") return src.motores.length ? src.motores : null;
          var alvo = semPlural(normLabel(f.label));
          var lista = [];
          src.gear.forEach(function (g) {
            var nome = String(g.name || "").trim();
            if (nome && semPlural(normLabel(g.ident || "")) === alvo && lista.indexOf(nome) < 0) lista.push(nome);
          });
          return lista.length ? lista : null;
        }
        function selectOpcoes(f, v, ops, rotulo) {
          var atual = v == null ? "" : String(v);
          var html = '<option value="">—</option>' + ops.map(function (o) {
            return '<option value="' + esc(o) + '"' + (o === atual ? " selected" : "") + ">" + esc(o) + "</option>";
          }).join("");
          // valor que não está mais no Estoque continua aparecendo, para não sumir
          if (atual && ops.indexOf(atual) < 0) html += '<option value="' + esc(atual) + '" selected>' + esc(atual) + "</option>";
          html += '<option value="__outro">Outro (digitar)…</option>';
          return '<select data-key="' + esc(f.key) + '" aria-label="' + esc(rotulo) + '">' + html + "</select>";
        }
        function renderAcerto() {
          var a = viewAcerto();
          $("a-note").textContent = "Acerto atual do " + kartNome(state.kartAtivo) + ". Altere os campos e toque em Salvar; só então a alteração vai para o log.";
          function node(n) {
            if (n.note) return '<p class="hint-p">' + esc(n.note) + "</p>";
            if (n.field) {
              var v = a[n.field.key];
              if (n.field.tipo === "onoff" || n.field.tipo === "onoff-texto") {
                var comTexto = n.field.tipo === "onoff-texto";
                var partes = comTexto ? separarOnOff(v) : { texto: "", estado: v };
                return '<div class="onoff' + (comTexto ? " comtexto" : "") + '"><span class="lbl">' + esc(n.field.label) + '</span><div class="seg" role="group" aria-label="' + esc(n.field.label) + '">' +
                  ["ON", "OFF"].map(function (o) {
                    return '<button type="button" data-onoff="' + esc(n.field.key) + '" data-val="' + o + '" aria-pressed="' + (partes.estado === o ? "true" : "false") + '">' + o + "</button>";
                  }).join("") + "</div>" +
                  (!comTexto ? "" : opcoesDe(n.field)
                    ? selectOpcoes(n.field, partes.texto, opcoesDe(n.field), "Modelo da " + n.field.label)
                    : '<input type="text" data-key="' + esc(n.field.key) + '" autocomplete="off" placeholder="Modelo (ex.: Nylon)" aria-label="Modelo da ' + esc(n.field.label) + '" value="' + esc(partes.texto) + '" />') +
                  "</div>";
              }
              if (n.field.tipo === "posicao") {
                var ops = ['<option value="">—</option>'];
                for (var pi = 1; pi <= n.field.posicoes; pi++)
                  ops.push('<option value="' + pi + '"' + (String(v) === String(pi) ? " selected" : "") + ">Posição " + pi + "</option>");
                // valor antigo fora das opções continua aparecendo, para não sumir
                if (v != null && v !== "" && !/^\d+$/.test(String(v)) || (/^\d+$/.test(String(v)) && (+v < 1 || +v > n.field.posicoes)))
                  ops.push('<option value="' + esc(v) + '" selected>' + esc(v) + "</option>");
                return "<label>" + esc(n.field.label) + '<select data-key="' + esc(n.field.key) + '">' + ops.join("") + "</select></label>";
              }
              var opcoes = opcoesDe(n.field);
              if (opcoes) return "<label>" + esc(n.field.label) + selectOpcoes(n.field, v, opcoes, n.field.label) + "</label>";
              var dica = n.field.un ? dicaDe(n.field) : n.field.obs;
              return '<label>' + esc(n.field.label) +
                (n.field.un ? '<span class="com-un">' : "") +
                '<input type="text" data-key="' + esc(n.field.key) + '" autocomplete="off"' +
                (n.field.un && !n.field.neg ? ' inputmode="decimal"' : "") +
                (dica ? ' placeholder="' + esc(dica) + '"' : "") +
                ' value="' + esc(v == null ? "" : v) + '" />' +
                (n.field.un ? '<span class="un" aria-hidden="true">' + esc(n.field.un) + "</span></span>" : "") +
                "</label>";
            }
            // Só os títulos com "#" do modelo abrem e fecham; grupos como "- Direita:" ficam sempre visíveis.
            if (n.lv === 4)
              return '<div class="grupo"><div class="grupo-t">' + esc(n.title) + '</div><div class="kids">' +
                n.kids.map(node).join("") + "</div></div>";
            return '<details class="lv' + n.lv + (n.lv === 1 ? " card" : "") + '" data-path="' + esc(n.path) + '"' +
              (openSet[n.path] ? " open" : "") + "><summary>" + esc(n.title) + '</summary><div class="kids">' +
              n.kids.map(node).join("") + "</div></details>";
          }
          $("a-form").innerHTML = TREE.root.kids.map(node).join("");
          renderKartTabs();
          renderSaveState();
        }
        function renderSaveState() {
          $("a-savebar").hidden = !isDirty(state.kartAtivo);
          document.querySelectorAll("#a-karts button").forEach(function (b) {
            b.classList.toggle("dirty", isDirty(b.getAttribute("data-akart")));
          });
          if (api.onChange) api.onChange();
        }

        /* ---------- Salvar / Descartar / Redefinir ---------- */
        // O acerto atual de um kart é sempre o registro mais recente do log.
        function atualizarAtual(k) {
          var last = logSorted(k)[0];
          if (last) state.drafts[k] = cleanAcerto(last.acerto);
        }
        function saveAcerto() {
          var k = state.kartAtivo;
          if (!isDirty(k)) { delete state.pending[k]; renderSaveState(); return; }
          var novo = cleanAcerto(state.pending[k]);
          var muds = diffAcerto(state.drafts[k], novo);
          var ruins = muds.filter(function (mu) { return CAMPO[mu.key] && CAMPO[mu.key].un && !numeroValido(mu.para); });
          if (ruins.length) {
            ruins.forEach(function (mu) {
              var el = document.querySelector('#a-form input[data-key="' + mu.key + '"]');
              if (el) el.classList.add("bad");
            });
            toast("Use só números em: " + ruins.map(function (mu) { return TREE.paths[mu.key] || mu.key; }).join("; ") + ".");
            return;
          }
          var redef = !!resetFlag[k] && diffAcerto(acertoPadrao(), novo).length === 0;
          var ts = state.dataPendente[k] || nowIso();
          state.acertoLog.push({
            id: uid(),
            ts: ts,
            kart: k,
            tipo: state.origemPendente[k] ? "importado" : redef ? "redefinir" : "alteracao",
            arquivo: state.origemPendente[k] || null,
            mudancas: muds,
            acerto: novo,
          });
          state.drafts[k] = cleanAcerto(novo);
          atualizarAtual(k); // um arquivo antigo entra no histórico sem trocar o acerto atual
          var antigo = diffAcerto(state.drafts[k], novo).length > 0;
          delete state.pending[k];
          delete state.origemPendente[k];
          delete state.dataPendente[k];
          delete resetFlag[k];
          persist();
          avisarNuvem();
          renderAcerto();
          renderLog();
          toast(antigo
            ? "Salvo como registro de " + fmtDateTime(ts) + ". O acerto atual continua o mais recente."
            : "Acerto salvo (" + muds.length + " alteração" + (muds.length > 1 ? "ões" : "") + ").");
        }
        function discardAcerto() {
          var k = state.kartAtivo;
          delete state.pending[k];
          delete state.origemPendente[k];
          delete state.dataPendente[k];
          delete resetFlag[k];
          persist();
          renderAcerto();
          toast("Alterações descartadas.");
        }
        function onReset() {
          var k = state.kartAtivo;
          state.pending[k] = acertoPadrao();
          delete state.origemPendente[k];
          delete state.dataPendente[k];
          resetFlag[k] = true;
          if (!isDirty(k)) {
            delete state.pending[k];
            toast("O acerto já está no padrão.");
          } else {
            toast("Valores padrão carregados. Toque em Salvar para gravar.");
          }
          persist();
          renderAcerto();
        }

        /* ---------- importar acerto (.md) ----------
           Cada linha é localizada pelo caminho na hierarquia do modelo, não pela posição.
           Assim funcionam também arquivos antigos, com campos a menos ou notas repetidas. */
        function normLabel(s) {
          return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
            .replace(/\s+/g, " ").trim().replace(/:$/, "").trim();
        }
        var MD_INDEX = (function () {
          var campos = {}, grupos = {}, heads = [], grp = null;
          MODELO.forEach(function (l) {
            if (l.t === "line") {
              var m = /^(#{1,3}) (.*)$/.exec(l.text);
              if (m) {
                heads = heads.slice(0, m[1].length - 1);
                heads[m[1].length - 1] = normLabel(m[2]);
                grp = null;
              } else if (/^- /.test(l.text)) {
                grp = normLabel(l.text.slice(2));
                grupos[heads.join("|") + "|" + grp] = true;
              }
            } else if (l.t === "field") {
              if (!l.indent) grp = null;
              campos[heads.join("|") + "|" + (l.indent ? grp + "|" : "") + normLabel(l.label)] = l;
              // onde o campo ficava em modelos antigos
              (l.antigos || []).forEach(function (a) {
                var segs = a.map(normLabel);
                campos[segs.join("|")] = l;
                grupos[segs.slice(0, -1).join("|")] = true;
              });
            }
          });
          return { campos: campos, grupos: grupos };
        })();
        function parseAcertoMd(text) {
          var acerto = {}, lidos = {}, estranhas = [], heads = [], grp = null;
          CAMPOS.forEach(function (f) { acerto[f.key] = null; });
          String(text).replace(/^\uFEFF/, "").split(/\r?\n/).forEach(function (raw) {
            if (!raw.trim() || /^\s*>/.test(raw)) return;
            var h = /^\s*(#{1,6})\s+(.*)$/.exec(raw);
            if (h) {
              heads = heads.slice(0, h[1].length - 1);
              heads[h[1].length - 1] = normLabel(h[2]);
              grp = null;
              return;
            }
            var m = /^(\s*)(?:[-*+]\s+)?(.*)$/.exec(raw);
            var recuado = m[1].length > 0, corpo = m[2], i = corpo.indexOf(":");
            var label = normLabel(i < 0 ? corpo : corpo.slice(0, i));
            var valor = i < 0 ? "" : corpo.slice(i + 1).trim();
            var sec = heads.join("|") + "|", f;
            if (recuado) {
              f = grp ? MD_INDEX.campos[sec + grp + "|" + label] : null;
            } else {
              f = MD_INDEX.campos[sec + label];
              if (f) grp = null;
              else if (MD_INDEX.grupos[sec + label] && !valor) { grp = label; return; }
            }
            if (!f) { estranhas.push(raw.trim()); return; }
            // a observação do modelo em branco ("_(mm)_") não é um valor
            if (f.obs && valor === "_(" + f.obs + ")_") valor = "";
            valor = semUnidade(f, valor);
            if (f.tipo !== "texto" && /^(on|off)$/i.test(valor)) valor = valor.toUpperCase();
            if (f.tipo === "onoff" && valor && valor !== "ON" && valor !== "OFF") estranhas.push(raw.trim());
            acerto[f.key] = valor || null;
            lidos[f.key] = true;
          });
          return {
            acerto: acerto,
            nLidos: Object.keys(lidos).length,
            faltando: CAMPOS.filter(function (f) { return !lidos[f.key]; }).map(function (f) { return TREE.paths[f.key]; }),
            estranhas: estranhas,
          };
        }
        // "Acerto - 2026_11_21 - Praga.md" -> kart Praga
        function detectKart(nome) {
          var partes = String(nome).replace(/\.[^.]+$/, "").split(" - ");
          var fim = normLabel(partes[partes.length - 1]);
          var k = kartsAtivos().filter(function (x) { return normLabel(x.arquivo) === fim; })[0];
          return k ? k.id : state.kartAtivo;
        }
        function onAcertoFile(file) {
          $("a-imp-msg").textContent = "";
          var fr = new FileReader();
          fr.onerror = function () { $("a-imp-msg").textContent = "Não foi possível ler o arquivo."; };
          fr.onload = function () {
            var r = parseAcertoMd(fr.result);
            if (!r.nLidos) {
              impPend = null;
              $("a-imp").hidden = true;
              $("a-imp-msg").textContent = "Este arquivo não segue o modelo de acerto.";
              return;
            }
            r.nome = file.name;
            r.kart = detectKart(file.name);
            // data e, se houver, horário do nome: "Acerto - 2026_11_28 (14_30) - Praga.md"
            var dm = /(\d{4})[_-](\d{2})[_-](\d{2})(?:\s*\((\d{2})[_:h](\d{2})\))?/.exec(file.name);
            $("a-imp-data").value = dm ? dm[1] + "-" + dm[2] + "-" + dm[3] : hoje();
            $("a-imp-hora").value = dm ? (dm[4] ? dm[4] + ":" + dm[5] : "00:00") : toLocalInput(new Date()).slice(11);
            impPend = r;
            renderImp();
          };
          fr.readAsText(file, "utf-8");
        }
        function renderImp() {
          var r = impPend, k = r.kart;
          var n = diffAcerto(state.drafts[k], r.acerto).length;
          var html = '<p class="imp-nome">' + esc(r.nome) + "</p>" +
            "<p>" + r.nLidos + " de " + CAMPOS.length + " campos lidos. " +
            (n ? n + " diferente" + (n > 1 ? "s" : "") + " do acerto salvo deste kart." : "Igual ao acerto salvo deste kart.") + "</p>";
          if (r.faltando.length) html += '<p class="imp-av">Não constam no arquivo e ficarão vazios: ' + esc(r.faltando.join("; ")) + ".</p>";
          if (r.estranhas.length) html += '<p class="imp-av">Linhas para conferir: ' + esc(r.estranhas.join("; ")) + ".</p>";
          if (isDirty(k)) html += '<p class="imp-av">As alterações não salvas deste kart serão substituídas.</p>';
          $("a-imp-info").innerHTML = html;
          $("a-imp-karts").innerHTML = kartsAtivos().map(function (x) {
            return '<button type="button" data-impkart="' + esc(x.id) + '" aria-pressed="' + (x.id === k ? "true" : "false") + '">' + esc(x.nome) + "</button>";
          }).join("");
          $("a-imp").hidden = false;
        }
        function applyAcertoImport() {
          if (!impPend) return;
          var r = impPend, k = r.kart;
          impPend = null;
          $("a-imp").hidden = true;
          state.kartAtivo = k;
          delete resetFlag[k];
          state.pending[k] = cleanAcerto(r.acerto);
          state.origemPendente[k] = r.nome;
          var dImp = $("a-imp-data").value;
          state.dataPendente[k] = dImp ? localInputToIso(dImp + "T" + ($("a-imp-hora").value || "00:00")) : nowIso();
          var mudou = isDirty(k);
          if (!mudou) {
            delete state.pending[k];
            delete state.origemPendente[k];
            delete state.dataPendente[k];
          }
          persist();
          renderAcerto();
          renderLog();
          toast(mudou ? "Acerto carregado. Confira e toque em Salvar." : "O acerto salvo já é igual a este arquivo.");
        }

        /* ---------- log do acerto ---------- */
        function renderLog() {
          renderKartsCfg();
          var k = state.kartAtivo;
          $("a-log-title").textContent = "Alterações · " + kartNome(k);
          var list = logSorted(k);
          if (!list.length) {
            $("a-log").innerHTML = '<p class="empty">Nenhuma alteração salva ainda.</p>';
            return;
          }
          function val(v, key) { return v == null || v === "" ? "vazio" : comUnidade(CAMPO[key], v); }
          // O que mudou é calculado contra o registro anterior no tempo; assim continua certo
          // depois de apagar um registro ou mudar a data de outro.
          var vazio = {};
          CAMPOS.forEach(function (f) { vazio[f.key] = null; });
          function linha(e, i) {
            var anterior = list[i + 1] ? list[i + 1].acerto : vazio;
            var ch = diffAcerto(anterior, e.acerto).map(function (mu) {
              return '<span class="log-ch">' + esc(TREE.paths[mu.key] || mu.key) + ": <s>" + esc(val(mu.de, mu.key)) + "</s> → <b>" + esc(val(mu.para, mu.key)) + "</b></span>";
            }).join("") || '<span class="log-ch">Sem diferença do registro anterior.</span>';
            var data = logEditData === e.id
              ? '<div class="row2 log-dt"><label>Data<input type="date" id="log-data" value="' + e.ts.slice(0, 10) + '" /></label>' +
                '<label>Hora<input type="time" id="log-hora" value="' + fmtDateTime(e.ts).slice(11) + '" /></label></div>' +
                '<div class="sctl"><button type="button" class="primary" data-log-dtok="' + esc(e.id) + '">Salvar data</button>' +
                '<button type="button" class="ghost" data-log-dtno="1">Cancelar</button></div>'
              : "";
            return '<li class="srow"><div class="sinfo full"><span class="sname">' + fmtDateTime(e.ts).slice(11) +
              (e.tipo === "redefinir" ? '<span class="log-tag">Redefinido</span>' : "") +
              (e.tipo === "importado" ? '<span class="log-tag">Importado</span>' : "") + "</span>" +
              (e.arquivo ? '<span class="smeta">' + esc(e.arquivo) + "</span>" : "") + ch + "</div>" + data +
              (logEditData === e.id ? "" :
                '<div class="sctl"><button type="button" class="ghost" data-log-md="' + esc(e.id) + '">.md</button>' +
                '<button type="button" class="ghost" data-log-dt="' + esc(e.id) + '">Mudar data</button>' +
                '<button type="button" class="del" data-log-del="' + esc(e.id) + '">Apagar</button></div>') +
              "</li>";
          }
          var grupos = [], porDia = {};
          list.forEach(function (e, i) {
            var key = e.ts.slice(0, 10);
            if (!porDia[key]) grupos.push(porDia[key] = { key: key, itens: [] });
            porDia[key].itens.push(linha(e, i));
          });
          $("a-log").innerHTML = grupos.map(function (g, gi) {
            var aberto = g.key in logDiasAbertos ? logDiasAbertos[g.key] : gi === 0;
            var n = g.itens.length;
            return '<details class="dia" data-logdia="' + g.key + '"' + (aberto ? " open" : "") + ">" +
              '<summary class="dia-h"><span class="dia-t"><b>' + fmtDia(g.key) + "</b><span>" + n + " alteraç" + (n > 1 ? "ões" : "ão") + "</span></span></summary>" +
              '<ul class="slist">' + g.itens.join("") + "</ul></details>";
          }).join("");
        }
        var logDiasAbertos = {}; // dia -> aberto/fechado (só nesta sessão)
        var logEditData = null;  // registro com a data sendo editada
        function depoisDoLog(k, msg) {
          atualizarAtual(k);
          persist();
          avisarNuvem();
          if (!$("a-form").contains(document.activeElement)) renderAcerto();
          renderLog();
          if (msg) toast(msg);
        }
        function apagarLog(id) {
          var e = state.acertoLog.filter(function (x) { return x.id === id; })[0];
          if (!e) return;
          state.acertoLog = state.acertoLog.filter(function (x) { return x.id !== id; });
          depoisDoLog(e.kart, "Registro de " + fmtDateTime(e.ts) + " apagado.");
        }
        function salvarDataLog(id) {
          var e = state.acertoLog.filter(function (x) { return x.id === id; })[0];
          var d = $("log-data").value, h = $("log-hora").value;
          if (!e || !d || !h) { toast("Informe a data e a hora."); return; }
          e.ts = localInputToIso(d + "T" + h);
          logEditData = null;
          logDiasAbertos[e.ts.slice(0, 10)] = true;
          depoisDoLog(e.kart, "Data alterada para " + fmtDateTime(e.ts) + ".");
        }

        
  /* ---------- gerenciar karts ----------
     Kart com dados só pode ser aposentado: excluir nunca apaga acerto, log ou stints. */
  function kartEmUso(id) {
    return logSorted(id).length > 0 || !!state.pending[id] ||
      (state.drafts[id] && diffAcerto(acertoPadrao(), state.drafts[id]).length > 0) ||
      !!(api.kartEmStints && api.kartEmStints(id));
  }
  function renderKartsCfg() {
    var ativos = kartsAtivos().length;
    $("k-list").innerHTML = '<ul class="slist">' + KARTS.map(function (k) {
      var uso = kartEmUso(k.id), ultimo = !k.aposentado && ativos === 1;
      return '<li class="srow"><div class="sinfo"><span class="sname">' + esc(k.nome) +
        (k.aposentado ? ' <span class="badge retired">Aposentado</span>' : "") + "</span>" +
        '<span class="smeta">Arquivo: ' + esc(k.arquivo) + (uso ? " · tem dados, não pode ser excluído" : "") + "</span></div>" +
        '<div class="sctl"><button type="button" class="ghost" data-kact="ret" data-id="' + esc(k.id) + '"' + (ultimo ? " disabled" : "") + ">" +
        (k.aposentado ? "Reativar" : "Aposentar") + "</button>" +
        '<button type="button" class="del" data-kact="del" data-id="' + esc(k.id) + '"' + (uso || ultimo ? " disabled" : "") + ">Excluir</button></div></li>";
    }).join("") + "</ul>";
  }
  function depoisKart() {
    garantirAtivo();
    persist();
    avisarNuvem();
    renderAcerto();
    renderLog();
  }
  function addKart() {
    var nome = $("k-nome").value.trim(), arq = limparArquivo($("k-arq").value) || limparArquivo(nome.split(" ")[0]);
    $("k-msg").textContent = "";
    if (!nome) { $("k-msg").textContent = "Informe o nome do kart."; return; }
    var repetido = KARTS.some(function (k) {
      return normLabel(k.nome) === normLabel(nome) || normLabel(k.arquivo) === normLabel(arq);
    });
    if (repetido) { $("k-msg").textContent = "Já existe um kart com esse nome ou nome de arquivo."; return; }
    var k = cleanKart({ id: "kart-" + uid(), nome: nome, arquivo: arq });
    KARTS.push(k);
    state.drafts[k.id] = acertoPadrao();
    state.kartAtivo = k.id;
    $("k-nome").value = "";
    $("k-arq").value = "";
    depoisKart();
    toast("Kart adicionado.");
  }
  function onKartLista(e) {
    var b = e.target.closest("button[data-kact]");
    if (!b || b.disabled) return;
    var id = b.getAttribute("data-id"), k = KARTS.filter(function (x) { return x.id === id; })[0];
    if (!k) return;
    if (b.getAttribute("data-kact") === "ret") {
      k.aposentado = !k.aposentado;
      depoisKart();
      toast(k.aposentado ? "Kart aposentado." : "Kart reativado.");
      return;
    }
    if (kartEmUso(id)) return;
    if (b.getAttribute("data-armed") !== "1") {
      b.setAttribute("data-armed", "1");
      b.textContent = "Confirmar";
      setTimeout(function () {
        if (b.isConnected) { b.removeAttribute("data-armed"); b.textContent = "Excluir"; }
      }, 3000);
      return;
    }
    KARTS.splice(KARTS.indexOf(k), 1);
    delete state.drafts[id];
    delete state.pending[id];
    delete state.origemPendente[id];
    depoisKart();
    toast("Kart excluído.");
  }

  function bind() {
    $("k-add").addEventListener("click", addKart);
    $("k-list").addEventListener("click", onKartLista);
    $("a-karts-cfg").addEventListener("toggle", renderKartsCfg);
    $("a-karts").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-akart]");
      if (!b) return;
      state.kartAtivo = b.getAttribute("data-akart");
      persist();
      renderAcerto();
      renderLog();
    });
    $("a-form").addEventListener("input", function (e) {
      var k = e.target.getAttribute && e.target.getAttribute("data-key");
      if (!k) return;
      var v = e.target.value;
      if (v === "__outro") {
        var campo = document.createElement("input");
        campo.type = "text";
        campo.setAttribute("data-key", k);
        campo.setAttribute("autocomplete", "off");
        campo.setAttribute("aria-label", e.target.getAttribute("aria-label") || "");
        campo.placeholder = "Digite";
        e.target.replaceWith(campo);
        campo.focus();
        return;
      }
      if (CAMPO[k] && CAMPO[k].un && e.target.tagName === "INPUT") {
        var limpo = v.replace(/[^0-9,.\-+~≈]/g, "");
        if (limpo !== v) e.target.value = v = limpo;
        e.target.classList.remove("bad");
      }
      var box = e.target.closest(".onoff");
      if (box) {
        // texto do modelo: mantém o ON/OFF escolhido
        var marcado = box.querySelector('button[aria-pressed="true"]');
        workAcerto()[k] = juntarOnOff(v, marcado ? marcado.getAttribute("data-val") : "");
      } else workAcerto()[k] = v.trim() === "" ? null : v;
      afterAcertoInput();
    });
    $("a-form").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-onoff]");
      if (!b) return;
      var k = b.getAttribute("data-onoff"), v = b.getAttribute("data-val");
      var a = workAcerto();
      var txt = b.closest(".onoff").querySelector("[data-key]");
      var atual = txt ? separarOnOff(a[k]).estado : a[k];
      var novo = atual === v ? "" : v; // tocar no já marcado desmarca
      a[k] = txt ? juntarOnOff(txt.value, novo) : novo || null;
      b.parentNode.querySelectorAll("button").forEach(function (x) {
        x.setAttribute("aria-pressed", novo === x.getAttribute("data-val") ? "true" : "false");
      });
      afterAcertoInput();
    });
    $("a-form").addEventListener("toggle", function (e) {
      var p = e.target.getAttribute && e.target.getAttribute("data-path");
      if (p) openSet[p] = e.target.open;
    }, true);
    $("a-save").addEventListener("click", saveAcerto);
    $("a-discard").addEventListener("click", discardAcerto);
    $("a-reset").addEventListener("click", onReset);
    $("a-import").addEventListener("click", function () { $("a-file").click(); });
    $("a-file").addEventListener("change", function () {
      if (this.files && this.files[0]) onAcertoFile(this.files[0]);
      this.value = "";
    });
    $("a-imp-karts").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-impkart]");
      if (!b || !impPend) return;
      impPend.kart = b.getAttribute("data-impkart");
      renderImp();
    });
    $("a-imp-ok").addEventListener("click", applyAcertoImport);
    $("a-imp-cancel").addEventListener("click", function () { impPend = null; $("a-imp").hidden = true; });
    $("a-log").addEventListener("toggle", function (e) {
      var d = e.target.getAttribute && e.target.getAttribute("data-logdia");
      if (d) logDiasAbertos[d] = e.target.open;
    }, true);
    var armado = null;
    $("a-log").addEventListener("click", function (e) {
      var del = e.target.closest("button[data-log-del]");
      if (del) {
        // apagar pede um segundo toque para confirmar
        if (armado !== del.dataset.logDel) {
          armado = del.dataset.logDel;
          del.dataset.armed = "1";
          del.textContent = "Confirmar";
          setTimeout(function () {
            if (armado === del.dataset.logDel && del.isConnected) { armado = null; del.dataset.armed = "0"; del.textContent = "Apagar"; }
          }, 3000);
          return;
        }
        armado = null;
        apagarLog(del.dataset.logDel);
        return;
      }
      var dt = e.target.closest("button[data-log-dt]");
      if (dt) { logEditData = dt.dataset.logDt; renderLog(); return; }
      var ok = e.target.closest("button[data-log-dtok]");
      if (ok) { salvarDataLog(ok.dataset.logDtok); return; }
      if (e.target.closest("button[data-log-dtno]")) { logEditData = null; renderLog(); return; }
      var b = e.target.closest("button[data-log-md]");
      if (!b) return;
      var en = state.acertoLog.filter(function (x) { return x.id === b.getAttribute("data-log-md"); })[0];
      if (en) download(mdName(en.kart, en.ts), acertoMd(en.acerto), "text/markdown;charset=utf-8");
    });
  }
  function renderTudo() { renderAcerto(); renderLog(); }
  function avisarNuvem() { if (window.KartSync) window.KartSync.changed(); }

  /* ---------- usado pela aba Pneus e pelo backup ---------- */
  api.KARTS = KARTS;
  api.kartsAtivos = kartsAtivos;
  api.kartNome = kartNome;
  api.nowIso = nowIso;
  api.toLocalInput = toLocalInput;
  api.localInputToIso = localInputToIso;
  api.fmtDateTime = fmtDateTime;
  api.fmtDia = fmtDia;
  api.hoje = hoje;
  api.mdName = mdName;
  api.md = acertoMd;
  api.limpar = function (a) { return a && typeof a === "object" ? cleanAcerto(a) : null; };
  api.salvo = function (k) { return state.drafts[k] ? cleanAcerto(state.drafts[k]) : null; };
  api.temPendencia = isDirty;
  // Acerto que valia naquele momento, para quando o kart é informado depois.
  api.acertoEm = function (k, iso) {
    var lista = logSorted(k), t = new Date(iso);
    var e = lista.filter(function (x) { return new Date(x.ts) <= t; })[0];
    return e ? cleanAcerto(e.acerto) : null;
  };
  api.backup = function () {
    return { karts: KARTS, acertos_salvos: state.drafts, acerto_log: logSorted().reverse() };
  };
  api.ler = function (x) {
    x = x || {};
    return {
      karts: (Array.isArray(x.karts) ? x.karts : []).map(cleanKart).filter(Boolean),
      salvos: x.acertos_salvos || {},
      log: (Array.isArray(x.acerto_log) ? x.acerto_log : []).map(cleanLogEntry).filter(Boolean),
    };
  };
  api.mesclar = function (x) {
    var map = {};
    state.acertoLog.forEach(function (e) { map[e.id] = e; });
    x.log.forEach(function (e) { map[e.id] = e; });
    state.acertoLog = Object.keys(map).map(function (k) { return map[k]; });
    (x.karts || []).forEach(function (k) {
      if (!isKart(k.id)) KARTS.push(k);
      if (!state.drafts[k.id]) state.drafts[k.id] = acertoPadrao();
    });
    KARTS.forEach(function (k) {
      var last = logSorted(k.id)[0], salvo = x.salvos[k.id];
      if (last) state.drafts[k.id] = cleanAcerto(last.acerto);
      else if (salvo && !diffAcerto(acertoPadrao(), state.drafts[k.id]).length) state.drafts[k.id] = cleanAcerto(salvo, acertoPadrao());
    });
    persist();
    avisarNuvem();
    renderTudo();
  };
  api.substituir = function (x) {
    if (x.karts && x.karts.some(function (k) { return !k.aposentado; })) {
      KARTS.length = 0;
      x.karts.forEach(function (k) { KARTS.push(k); });
    }
    state.acertoLog = x.log.slice();
    state.pending = {};
    state.origemPendente = {};
    state.dataPendente = {};
    KARTS.forEach(function (k) {
      var last = logSorted(k.id)[0], salvo = x.salvos[k.id];
      state.drafts[k.id] = last ? cleanAcerto(last.acerto) : salvo ? cleanAcerto(salvo, acertoPadrao()) : acertoPadrao();
    });
    garantirAtivo();
    persist();
    avisarNuvem();
    renderTudo();
  };
  // chamado quando Equipamentos ou Motores mudam (não atrapalha quem está digitando)
  api.atualizarOpcoes = function () {
    if (!$("a-form").contains(document.activeElement)) renderAcerto();
  };
  api.temDados = function () {
    return state.acertoLog.length > 0 || KARTS.some(function (k) {
      return diffAcerto(acertoPadrao(), state.drafts[k.id]).length > 0;
    });
  };
  // Acerto ainda no padrão e sem histórico não vai para a nuvem: um aparelho novo
  // não pode sobrescrever o acerto real de outro aparelho com os valores padrão.
  api.dadosSync = function () {
    var salvos = {};
    KARTS.forEach(function (k) {
      if (logSorted(k.id).length || diffAcerto(acertoPadrao(), state.drafts[k.id]).length) salvos[k.id] = state.drafts[k.id];
    });
    return { karts: KARTS, log: state.acertoLog, salvos: salvos };
  };
  // Alterações vindas de outro aparelho. O que está sendo digitado (pendente) não é tocado.
  api.aplicarSync = function (lista) {
    lista.forEach(function (c) {
      if (c.col !== "karts") return;
      var i = -1;
      KARTS.forEach(function (k, n) { if (k.id === c.id) i = n; });
      if (c.deleted) {
        if (i > -1 && KARTS.length > 1) {
          KARTS.splice(i, 1);
          delete state.drafts[c.id];
          delete state.pending[c.id];
          delete state.origemPendente[c.id];
        }
        return;
      }
      var kart = cleanKart(c.data);
      if (!kart) return;
      if (i > -1) KARTS[i] = kart;
      else KARTS.push(kart);
      if (!state.drafts[kart.id]) state.drafts[kart.id] = acertoPadrao();
    });
    if (!kartsAtivos().length) KARTS[0].aposentado = false;
    garantirAtivo();
    lista.forEach(function (c) {
      if (c.col === "acertoLog") {
        state.acertoLog = state.acertoLog.filter(function (e) { return e.id !== c.id; });
        if (!c.deleted) {
          var e = cleanLogEntry(c.data);
          if (e) state.acertoLog.push(e);
        }
      } else if (c.col === "acertoSalvo" && !c.deleted && isKart(c.id)) {
        state.drafts[c.id] = cleanAcerto(c.data, acertoPadrao());
      }
    });
    // com alterações feitas em aparelhos diferentes, vale o Salvar mais recente
    KARTS.forEach(function (k) {
      var last = logSorted(k.id)[0];
      if (last) state.drafts[k.id] = cleanAcerto(last.acerto);
    });
    persist();
    renderLog();
    if (!$("a-form").contains(document.activeElement)) renderAcerto();
    else renderSaveState();
  };

  window.KartAcerto = api;
  load();
  renderTudo();
  bind();
})();
