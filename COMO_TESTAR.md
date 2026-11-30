# Manual: como baixar e testar o ARGUS

> **Só quer ver funcionando?** Abra https://rodovalho1501.github.io/argus-ai/ — não precisa instalar nada.
> O manual completo em PDF, com prints das telas, está em [docs/Manual-ARGUS.pdf](docs/Manual-ARGUS.pdf).

Este guia é para quem quer rodar o projeto no próprio computador. Leva uns 5 minutos.

---

## 1. Instale o Node.js (só na primeira vez)

1. Acesse **https://nodejs.org** e baixe a versão **LTS** (botão verde).
2. Instale clicando em *Avançar* até o fim (pode deixar todas as opções padrão).
3. Confira se deu certo: abra o **Prompt de Comando** (Windows) ou o **Terminal** (Mac/Linux) e digite:

   ```
   node --version
   ```

   Deve aparecer algo como `v22.13.0` ou maior (`v24...`). Se aparecer um número menor que 22.13, instale a versão mais nova.

> O projeto **não** precisa de banco de dados instalado: ele usa o SQLite que já vem dentro do Node.js.

---

## 2. Baixe o projeto

Escolha **uma** das opções:

### Opção A — Baixar o ZIP (mais fácil)

1. Abra **https://github.com/Rodovalho1501/argus-ai**
2. Clique no botão verde **`<> Code`** → **Download ZIP**.
3. Extraia o ZIP (botão direito → *Extrair tudo…*). Vai ser criada uma pasta `argus-ai-main`.

### Opção B — Com Git

```
git clone https://github.com/Rodovalho1501/argus-ai.git
```

---

## 3. Abra o terminal dentro da pasta do projeto

- **Windows:** abra a pasta `argus-ai-main` (ou `argus-ai`) no Explorador de Arquivos, clique na barra de endereço, digite `cmd` e aperte **Enter**.
- **Mac:** botão direito na pasta → *Serviços* → *Novo Terminal na Pasta*.
- **Linux:** botão direito dentro da pasta → *Abrir no terminal*.

Para confirmar que está na pasta certa, digite `dir` (Windows) ou `ls` (Mac/Linux): deve aparecer `package.json` na lista.

---

## 4. Instale e rode

Digite os dois comandos, um de cada vez:

```
npm install
```

```
npm start
```

Quando aparecer a mensagem abaixo, está funcionando:

```
Banco criado com dados de demonstração.
ARGUS rodando em http://localhost:3000
```

Abra o navegador em **http://localhost:3000**

> **Não feche o terminal** enquanto estiver testando — ele é o servidor. Para parar, aperte `Ctrl + C`.

---

## 5. Roteiro de teste (passo a passo)

Na tela inicial, escolha um perfil. Não há senha.

| Perfil | Papel | O que pode fazer |
|---|---|---|
| Marya Laura Menezes | Usuário | Envia agentes e acompanha as revisões |
| Breno Cardoso Vieira | Usuário | Envia agentes e acompanha as revisões |
| Karen Quézia Oliveira | Revisor | Valida/veta agentes e cadastra modelos |
| Felipe Jaber Andrade | Revisor | Valida/veta agentes e cadastra modelos |

### Parte 1 — Como usuário (Marya)

1. Entre como **Marya Laura Menezes**.
2. Em **Meus agentes** você verá 3 agentes: dois *Vetados* e um *Em revisão*.
3. Clique em **Ver** no *Assistente de projetos* para ler as instruções e o motivo do veto (ticket #5).
4. Clique em **Editar e reenviar** nesse mesmo agente.
5. No campo *Instruções*, troque a última linha
   `- Inclua os dados de contato do cliente em cada relatório.`
   por
   `- Use somente dados internos dos projetos.`
6. Clique em **Reenviar para revisão** → aparece o aviso *“Agente reenviado: um novo ticket foi aberto para revisão.”* e o status vira **Em revisão (Ticket #6)**.
7. (Opcional) Clique em **+ Enviar agente** e cadastre um agente novo. Você pode usar **Carregar de um arquivo .md** para importar as instruções de um arquivo.
8. Clique em **Sair do ambiente** (canto inferior esquerdo).

### Parte 2 — Como revisor (Karen)

1. Entre como **Karen Quézia Oliveira**.
2. No menu, abra **Revisões** — o número ao lado mostra quantos tickets estão pendentes.
3. No ticket **#6** (marcado como *Reenvio*), clique em **Revisar**. Repare que aparece a *revisão anterior* para comparar.
4. Escolha **Validar e liberar**, escreva uma justificativa (ex.: *Instruções ajustadas: só dados internos.*) e, se quiser, uma ressalva (ex.: *Revise os relatórios antes de enviar para fora da área.*).
5. Clique em **Validar agente**.
6. Vá em **Agentes → Liberados para todos**: o *Assistente de projetos* agora aparece liberado, com a ressalva.
7. Teste também **vetar** o ticket #2 (*Assistente de RH*): ao escolher **Vetar**, aparece a opção *Permitir que o autor edite e reenvie*. Se desmarcar, o autor verá **“Sem nova revisão.”** e não poderá reenviar.
8. Em **Sites e modelos**, cadastre um modelo novo (ex.: Site `Mistral`, Modelo `Large 3`, Endereço `https://chat.mistral.ai`).

### Parte 3 — Regras que dá para conferir

- Um revisor **não consegue revisar o próprio agente** (aparece *“Enviado por você”* no lugar do botão).
- Um usuário comum **não vê** a tela de Revisões nem consegue cadastrar modelos.
- Agentes em revisão ou vetados **só aparecem** para quem enviou e para os revisores.
- O **Breno** tem um agente vetado *sem nova revisão* (*Triagem de currículos*): ele não tem o botão *Editar e reenviar*.

---

## 6. Voltar ao estado inicial

Para apagar tudo o que foi testado e recriar os dados de demonstração, pare o servidor (`Ctrl + C`) e rode:

```
npm run reset
```

Depois `npm start` de novo.

---

## 7. Rodar os testes automáticos (opcional)

```
npm test
```

Deve terminar com `pass 13` e `fail 0`.

---

## Problemas comuns

| Problema | Solução |
|---|---|
| `'node' não é reconhecido como comando` | O Node.js não foi instalado ou o terminal foi aberto antes da instalação. Instale e **abra um terminal novo**. |
| `No such built-in module: node:sqlite` ou erro de versão | Seu Node.js é antigo. Instale a versão LTS em https://nodejs.org (precisa ser 22.13 ou maior). |
| `npm error enoent ... package.json` | O terminal não está dentro da pasta do projeto. Volte ao passo 3. |
| `EADDRINUSE: address already in use :::3000` | A porta 3000 está ocupada. Rode em outra porta: no Windows `set PORT=3001 && npm start`; no Mac/Linux `PORT=3001 npm start`. Depois abra http://localhost:3001 |
| No PowerShell aparece erro de *execução de scripts desabilitada* | Use o **Prompt de Comando** (`cmd`) em vez do PowerShell, ou rode `npm.cmd install` e `npm.cmd start`. |
| A página abre sem estilo ou fontes diferentes | As fontes vêm do Google Fonts; sem internet o sistema usa uma fonte parecida e tudo continua funcionando. |
