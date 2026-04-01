// Colapsa/expande seção de upload ou processamento
function toggleSection(sectionId) {
    const body = document.getElementById(sectionId + '-body');
    const chevron = document.getElementById(sectionId + '-chevron');
    if (!body) return;
    const isCollapsed = body.classList.toggle('collapsed');
    if (chevron) chevron.style.transform = isCollapsed ? 'rotate(-90deg)' : '';
}

function collapseSection(sectionId) {
    const body = document.getElementById(sectionId + '-body');
    const chevron = document.getElementById(sectionId + '-chevron');
    if (!body) return;
    body.classList.add('collapsed');
    if (chevron) chevron.style.transform = 'rotate(-90deg)';
}

// Atualiza indicador de etapa no top nav
function setNavStep(step) {
    [1, 2, 3].forEach(n => {
        const el = document.getElementById(`nav-step-${n}`);
        if (!el) return;
        el.classList.remove('active', 'done');
        if (n < step) el.classList.add('done');
        else if (n === step) el.classList.add('active');
    });
}

// Variáveis globais
let uploadedFiles = {};
let inventoryData = [];
let filteredData = [];
let currentInventoryTab = 'nao-st'; // Aba de inventário ativa (nao-st, st-puro, st-misto)
let currentMainCategory = 'mercadorias'; // Categoria principal: 'mercadorias' ou 'nao-comerciais'
let currentTipoItem = '07'; // Tipo de item ativo quando em 'nao-comerciais': '07', '08', '99'
let currentSubImpDev = 'importacao'; // Sub-aba ativa em 'operacoes-especiais': 'importacao', 'devolucao', 'outras', 'transferencia', 'uso_consumo', 'remessa_retorno'
let deletedItems = [];
let movimentacaoData = [];
let entradaPlanilhaData = [];
let saidaPlanilhaData = [];
let saidaPlanilhaCount = 0;   // contagem server-side — válida mesmo quando saidaPlanilhaData está vazio
let selectedItems = new Set(); // Armazena os índices dos itens selecionados
let currentModalData = null; // Armazena os dados do modal atual para exportação
let dadosContribuinte = {}; // Dados do contribuinte (Razão Social, CNPJ, IE)
let similarityGroups = []; // Grupos de similaridade detectados
let produtosComSimilaridade = new Set(); // Códigos com similaridade detectada
let analiseNotasNaoEscrituradas = null; // Dados da análise de notas não escrituradas
let chavesNaoEscrituradas = []; // Lista unificada de chaves não escrituradas (Tipo 1 + Tipo 2)
let chavesComEventos = {}; // Mapa de chaves com eventos fiscais (chave -> desc_evento)
let analiseDivergenciasTributarias = null; // Dados da análise de divergências tributárias
let divergenciasFiltradas = []; // Divergências após aplicar filtros

// Elementos DOM
const anoReferencia = document.getElementById('ano-referencia');
const spedAtualFiles = document.getElementById('sped-atual-files');
const spedAtualFolder = document.getElementById('sped-atual-folder');
const spedAnteriorFiles = document.getElementById('sped-anterior-files');
const spedAnteriorFolder = document.getElementById('sped-anterior-folder');
const entradaFile = document.getElementById('entrada-file');
const saidaFile = document.getElementById('saida-file');
const eventosFile = document.getElementById('eventos-file');
const uploadBtn = document.getElementById('upload-btn');
const processBtn = document.getElementById('process-btn');
const exportExcelBtn = document.getElementById('export-excel-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');
const exportPdfBtn = document.getElementById('export-pdf-btn');
const detectSimilarityBtn = document.getElementById('detect-similarity-btn');
const notasNaoEscrituradasBtn = document.getElementById('notas-nao-escrituradas-btn');
const divergenciasTributariasBtn = document.getElementById('divergencias-tributarias-btn');
const similarityThreshold = document.getElementById('similarity-threshold');
const thresholdValue = document.getElementById('threshold-value');
const redetectBtn = document.getElementById('redetect-btn');
const closeSimilarityBtn = document.getElementById('close-similarity-btn');
const searchInput = document.getElementById('search-input');
const resetSearchBtn = document.getElementById('reset-search-btn');
const filterBtns = document.querySelectorAll('.filter-btn');
const newAnalysisBtn = document.getElementById('new-analysis-btn');

// Mostrar lista de arquivos selecionados
if (spedAtualFiles) {
    spedAtualFiles.addEventListener('change', (e) => {
        displayFileList(e.target.files, 'sped-atual-list');
    });
}

if (spedAtualFolder) {
    spedAtualFolder.addEventListener('change', (e) => {
        const txtFiles = Array.from(e.target.files).filter(f => f.name.endsWith('.txt'));
        if (spedAtualFiles) spedAtualFiles.files = createFileList(txtFiles);
        displayFileList(txtFiles, 'sped-atual-list');
    });
}

if (spedAnteriorFiles) {
    spedAnteriorFiles.addEventListener('change', (e) => {
        displayFileList(e.target.files, 'sped-anterior-list');
    });
}

if (spedAnteriorFolder) {
    spedAnteriorFolder.addEventListener('change', (e) => {
        const txtFiles = Array.from(e.target.files).filter(f => f.name.endsWith('.txt'));
        if (spedAnteriorFiles) spedAnteriorFiles.files = createFileList(txtFiles);
        displayFileList(txtFiles, 'sped-anterior-list');
    });
}

if (entradaFile) {
    entradaFile.addEventListener('change', (e) => {
        document.getElementById('entrada-name').textContent = e.target.files[0]?.name || 'Nenhum arquivo selecionado';
    });
}

if (saidaFile) {
    saidaFile.addEventListener('change', (e) => {
        document.getElementById('saida-name').textContent = e.target.files[0]?.name || 'Nenhum arquivo selecionado';
    });
}

if (eventosFile) {
    eventosFile.addEventListener('change', (e) => {
        document.getElementById('eventos-name').textContent = e.target.files[0]?.name || 'Nenhum arquivo selecionado';
    });
}

function displayFileList(files, elementId) {
    const listElement = document.getElementById(elementId);

    if (files.length === 0) {
        listElement.innerHTML = 'Nenhum arquivo selecionado';
        return;
    }

    let html = `<strong>${files.length} arquivo(s) selecionado(s):</strong><br>`;
    for (let i = 0; i < files.length; i++) {
        html += `<div class="file-list-item">${i + 1}. ${files[i].name}</div>`;
    }
    listElement.innerHTML = html;
}

// Upload de arquivos
if (uploadBtn) {
    uploadBtn.addEventListener('click', async () => {
        if (!spedAtualFiles || spedAtualFiles.files.length === 0) {
            showMessage('Por favor, selecione pelo menos um arquivo SPED do ano corrente (ano base)', 'error');
            return;
        }

    const formData = new FormData();

    // Adicionar ano de referência
    formData.append('ano_referencia', anoReferencia.value);

    // Adicionar arquivos SPED do ano atual
    for (let i = 0; i < spedAtualFiles.files.length; i++) {
        formData.append('sped_atual_files', spedAtualFiles.files[i]);
    }

    // Adicionar arquivos SPED do ano anterior
    for (let i = 0; i < spedAnteriorFiles.files.length; i++) {
        formData.append('sped_anterior_files', spedAnteriorFiles.files[i]);
    }

    // Adicionar planilhas
    if (entradaFile.files[0]) {
        formData.append('entrada_file', entradaFile.files[0]);
    }

    if (saidaFile.files[0]) {
        formData.append('saida_file', saidaFile.files[0]);
    }

    if (eventosFile.files[0]) {
        formData.append('eventos_file', eventosFile.files[0]);
    }

    showLoading(true);

    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            uploadedFiles = data.files;
            showUploadMessage(`Arquivos enviados com sucesso! ${data.total_files} arquivo(s) processado(s).\n\nClique no botão abaixo para processar o inventário.`, 'success');

            // Mostrar seção de processamento e colapsar seção de upload
            document.querySelector('.process-section').style.display = 'block';
            collapseSection('upload-section');
            setNavStep(2);
        } else {
            showUploadMessage(data.error || 'Erro ao enviar arquivos', 'error');
        }
    } catch (error) {
        const msg = error.message === 'Failed to fetch'
            ? 'Falha no envio: o caminho da pasta onde o programa está instalado pode estar longo demais (limite do Windows: 260 caracteres). Reduza o nome das pastas e arquivos e tente novamente.'
            : 'Erro ao enviar arquivos: ' + error.message;
        showUploadMessage(msg, 'error');
    } finally {
        showLoading(false);
    }
    });
}

// Processar inventário
if (processBtn) {
    processBtn.addEventListener('click', async () => {
    showLoading(true, true); // Mostrar loading com barra de progresso

    try {
        const response = await fetch('/process', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                files: uploadedFiles,
                ano_referencia: anoReferencia.value
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Completar progresso antes de processar
            completeProgress();

            // Pequeno delay para mostrar 100%
            await new Promise(resolve => setTimeout(resolve, 300));

            inventoryData = data.inventario;

            // Armazenar dados para auditoria de divergências
            movimentacaoData = data.movimentacao || [];
            entradaPlanilhaData = data.entrada_planilha || [];
            saidaPlanilhaData = data.saida_planilha || [];
            // Contagem server-side: usada para habilitar botões mesmo quando os dados não vêm na resposta
            saidaPlanilhaCount = data.saida_planilha_count ?? saidaPlanilhaData.length;

            // Armazenar e exibir dados do contribuinte
            dadosContribuinte = data.dados_contribuinte || {};
            updateContribuinteInfo(dadosContribuinte);

            // SEMPRE mostrar seção de análises avançadas após processar
            const quickAnalysisSection = document.getElementById('quick-analysis-section');
            if (quickAnalysisSection) {
                quickAnalysisSection.style.display = 'block';
            }

            // SEMPRE mostrar botão de divergências tributárias (independente de eventos)
            if (divergenciasTributariasBtn) {
                divergenciasTributariasBtn.style.display = 'flex';

                // Verificar se planilha de saída está carregada (usa contagem server-side)
                if (saidaPlanilhaCount === 0) {
                    divergenciasTributariasBtn.disabled = true;
                    divergenciasTributariasBtn.title = 'Planilha de saídas obrigatória. Faça o upload da planilha de vendas.';
                    divergenciasTributariasBtn.style.opacity = '0.5';
                    divergenciasTributariasBtn.style.cursor = 'not-allowed';
                } else {
                    divergenciasTributariasBtn.disabled = false;
                    divergenciasTributariasBtn.title = 'Análise Entrada x Saída (ICMS)';
                    divergenciasTributariasBtn.style.opacity = '1';
                    divergenciasTributariasBtn.style.cursor = 'pointer';
                }
            }

            // Armazenar mapa de chaves com eventos (sempre, se existir)
            chavesComEventos = data.chaves_com_eventos || {};

            // Processar análise de notas não escrituradas se houver arquivo de eventos
            let totalRemovidos = 0;
            if (data.analise_notas_nao_escrituradas) {
                analiseNotasNaoEscrituradas = data.analise_notas_nao_escrituradas;

                // Armazenar lista unificada de chaves não escrituradas (Tipo 1 + Tipo 2)
                chavesNaoEscrituradas = data.chaves_nao_escrituradas || [];
                totalRemovidos = data.produtos_removidos || 0;

                // Mostrar botão de notas não escrituradas (SÓ se tiver eventos)
                if (notasNaoEscrituradasBtn) {
                    notasNaoEscrituradasBtn.style.display = 'flex';
                }
            }

            // Processar análise de operações internas se houver
            if (data.analise_operacoes_internas) {
                exibirBotaoOperacoesInternas(data.analise_operacoes_internas);
            }

            // Guardar dados completos para recálculo de inventário
            if (data.dados_recalculo) {
                dadosRecalculo = data.dados_recalculo;
                console.log('📦 Dados de recálculo armazenados');
            }

            // Mensagem de sucesso
            if (totalRemovidos > 0) {
                showMessage(`Inventário processado com sucesso! ${data.total_produtos} produtos encontrados. ${totalRemovidos} produtos removidos por notas problemáticas.`, 'success');
            } else {
                showMessage(`Inventário processado com sucesso! ${data.total_produtos} produtos encontrados.`, 'success');
            }

            // Mostrar seção de resultados e colapsar seções de upload e processamento
            document.querySelector('.results-section').style.display = 'block';
            collapseSection('upload-section');
            collapseSection('process-section');
            setNavStep(3);

            // Mostrar botão Nova Análise
            if (newAnalysisBtn) {
                newAnalysisBtn.style.display = 'block';
            }

            // Habilitar botão Salvar Backup
            const salvarBackupBtn = document.getElementById('salvar-backup-btn');
            if (salvarBackupBtn) {
                salvarBackupBtn.disabled = false;
                salvarBackupBtn.title = 'Salvar estado atual para continuar depois';
            }

            // Mostrar seção de resumo ST e abas de inventário
            const stSummarySection = document.getElementById('st-summary');
            const mainCategoryTabs = document.getElementById('main-category-tabs');
            const inventoryTabsSt = document.getElementById('inventory-tabs-st');
            const inventoryTabsTipo = document.getElementById('inventory-tabs-tipo');

            if (stSummarySection) stSummarySection.style.display = 'block';
            if (mainCategoryTabs) mainCategoryTabs.style.display = 'flex';

            // Por padrão, mostrar abas ST (categoria Mercadorias está ativa)
            if (inventoryTabsSt) inventoryTabsSt.style.display = 'flex';
            if (inventoryTabsTipo) inventoryTabsTipo.style.display = 'none';

            // DEBUG: Verificar distribuição de tipo_item
            const tipoItemCount = {};
            inventoryData.forEach(item => {
                const tipo = item.tipo_item || 'vazio';
                tipoItemCount[tipo] = (tipoItemCount[tipo] || 0) + 1;
            });
            console.log('=== DEBUG: Distribuição de tipo_item ===');
            console.log(tipoItemCount);
            console.log('Total de itens:', inventoryData.length);

            // Contagem específica para não comerciais
            const naoComerciais = inventoryData.filter(item => {
                const tipo = item.tipo_item || '';
                return tipo === '07' || tipo === '08' || tipo === '99';
            });
            console.log('Itens Não Comerciais (07, 08, 99):', naoComerciais.length);
            if (naoComerciais.length > 0) {
                console.log('Exemplo de item não comercial:', naoComerciais[0]);
            }

            // Garantir categoria padrão (Mercadorias) e aplicar filtros
            switchMainCategory('mercadorias');

            // Atualizar estatísticas
            updateStatistics();

            // Ocultar botão de similaridade inicialmente (filtro padrão é "Todos")
            const detectBtn = document.getElementById('detect-similarity-btn');
            if (detectBtn) {
                detectBtn.style.display = 'none';
            }

            // Scroll para resultados
            document.querySelector('.results-section').scrollIntoView({ behavior: 'smooth' });
        } else {
            showMessage(data.error || 'Erro ao processar inventário', 'error');
        }
    } catch (error) {
        showMessage('Erro ao processar inventário: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
    });
}

// Atualizar informações do contribuinte
function updateContribuinteInfo(dados) {
    const contribuinteSection = document.getElementById('contribuinte-info');

    if (dados && (dados.razao_social || dados.cnpj || dados.inscricao_estadual)) {
        // Formatar CNPJ
        const cnpjFormatado = formatCNPJ(dados.cnpj);

        document.getElementById('contribuinte-razao-social').textContent = dados.razao_social || '-';
        document.getElementById('contribuinte-cnpj').textContent = cnpjFormatado || '-';
        document.getElementById('contribuinte-ie').textContent = dados.inscricao_estadual || '-';

        contribuinteSection.style.display = 'block';
    } else {
        contribuinteSection.style.display = 'none';
    }
}

// Formatar CNPJ (XX.XXX.XXX/XXXX-XX)
function formatCNPJ(cnpj) {
    if (!cnpj) return '';
    // Remove caracteres não numéricos
    const numeros = cnpj.replace(/\D/g, '');
    // Formata CNPJ
    if (numeros.length === 14) {
        return numeros.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return cnpj; // Retorna original se não tiver 14 dígitos
}

// Atualizar estatísticas
function updateStatistics() {
    const stats = calculateStatistics(inventoryData);

    // Formatar com número e percentual (percentual em tamanho menor)
    document.getElementById('total-itens').innerHTML = `${stats.total_itens} <span class="percentage">(100,00%)</span>`;
    document.getElementById('itens-ok').innerHTML = `${stats.itens_ok} <span class="percentage">(${stats.percentual_ok}%)</span>`;
    document.getElementById('itens-saida-sem-nf').innerHTML = `${stats.itens_saida_sem_nf} <span class="percentage">(${stats.percentual_saida_sem_nf}%)</span>`;
    document.getElementById('itens-entrada-sem-nf').innerHTML = `${stats.itens_entrada_sem_nf} <span class="percentage">(${stats.percentual_entrada_sem_nf}%)</span>`;

    // Card de transferidos (visível apenas quando há transferências)
    const cardTransferidos = document.querySelector('.stat-transferidos');
    if (cardTransferidos) {
        document.getElementById('itens-transferidos').textContent = stats.itens_transferidos;
        cardTransferidos.style.display = stats.itens_transferidos > 0 ? '' : 'none';
    }

    document.getElementById('valor-sped').textContent = formatCurrency(stats.valor_estoque_final_sped);

    // Sempre atualizar resumo ST junto com as estatísticas gerais
    updateSTSummaryCards();
}

// Calcular estatísticas
function calculateStatistics(data) {
    // Excluir produtos deletados e agrupados
    const activeData = data.filter(item => !item.deleted && !item.agrupado);

    // Itens consumidos por transferência Imp/Dev (quantidades movidas para outro produto)
    const isConsumedByTransfer = item =>
        item.transferido_manualmente && item.transferencia_info && item.transferencia_info.produto_destino;
    const itens_transferidos = activeData.filter(isConsumedByTransfer).length;

    // Base efetiva: exclui itens Imp/Dev consumidos e itens Imp/Dev não transferidos
    const effectiveData = activeData.filter(item => !isConsumedByTransfer(item) && !item.categoria_especial);
    const total_itens = effectiveData.length;
    const itens_ok = effectiveData.filter(item => item.status === 'PRODUTOS_SEM_ALTERACAO').length;
    const itens_saida_sem_nf = effectiveData.filter(item => item.status === 'SAIDA_SEM_NF').length;
    const itens_entrada_sem_nf = effectiveData.filter(item => item.status === 'ENTRADA_SEM_NF').length;
    const valor_estoque_final_sped = effectiveData.reduce((sum, item) => sum + item.valor_estoque_final_sped, 0);

    // Estatísticas ST — sobre base efetiva (reflete saldos após transferências)
    const itens_st_puro = effectiveData.filter(item => item.classificacao_st === 'ST_PURO').length;
    const itens_st_misto = effectiveData.filter(item => item.classificacao_st === 'ST_MISTO').length;
    const itens_nao_st = effectiveData.filter(item => item.classificacao_st === 'NAO_ST').length;
    const valor_st_puro = effectiveData.filter(item => item.classificacao_st === 'ST_PURO').reduce((sum, item) => sum + item.valor_estoque_final_sped, 0);
    const valor_st_misto = effectiveData.filter(item => item.classificacao_st === 'ST_MISTO').reduce((sum, item) => sum + item.valor_estoque_final_sped, 0);
    const valor_nao_st = effectiveData.filter(item => item.classificacao_st === 'NAO_ST').reduce((sum, item) => sum + item.valor_estoque_final_sped, 0);

    // Calcular percentuais com 2 casas decimais
    const percentual_ok = total_itens > 0 ? ((itens_ok / total_itens) * 100).toFixed(2) : '0,00';
    const percentual_saida_sem_nf = total_itens > 0 ? ((itens_saida_sem_nf / total_itens) * 100).toFixed(2) : '0,00';
    const percentual_entrada_sem_nf = total_itens > 0 ? ((itens_entrada_sem_nf / total_itens) * 100).toFixed(2) : '0,00';
    const percentual_st_puro = total_itens > 0 ? ((itens_st_puro / total_itens) * 100).toFixed(2) : '0,00';
    const percentual_st_misto = total_itens > 0 ? ((itens_st_misto / total_itens) * 100).toFixed(2) : '0,00';
    const percentual_nao_st = total_itens > 0 ? ((itens_nao_st / total_itens) * 100).toFixed(2) : '0,00';

    return {
        total_itens,
        itens_transferidos,
        itens_ok,
        itens_saida_sem_nf,
        itens_entrada_sem_nf,
        valor_estoque_final_sped,
        percentual_ok: percentual_ok.replace('.', ','),
        percentual_saida_sem_nf: percentual_saida_sem_nf.replace('.', ','),
        percentual_entrada_sem_nf: percentual_entrada_sem_nf.replace('.', ','),
        itens_st_puro,
        itens_st_misto,
        itens_nao_st,
        valor_st_puro,
        valor_st_misto,
        valor_nao_st,
        percentual_st_puro: percentual_st_puro.replace('.', ','),
        percentual_st_misto: percentual_st_misto.replace('.', ','),
        percentual_nao_st: percentual_nao_st.replace('.', ',')
    };
}

// Atualizar cards de resumo ST
function updateSTSummaryCards() {
    const stats = calculateStatistics(inventoryData);

    // Atualizar card Não-ST
    document.getElementById('st-nao-st-count').textContent = stats.itens_nao_st;
    document.getElementById('st-nao-st-value').textContent = formatCurrency(stats.valor_nao_st);

    // Atualizar card ST Puro
    document.getElementById('st-puro-count').textContent = stats.itens_st_puro;
    document.getElementById('st-puro-value').textContent = formatCurrency(stats.valor_st_puro);

    // Atualizar card ST Misto
    document.getElementById('st-misto-count').textContent = stats.itens_st_misto;
    document.getElementById('st-misto-value').textContent = formatCurrency(stats.valor_st_misto);
}

// Trocar aba de inventário
function switchInventoryTab(tabName) {
    // Atualizar variável global
    currentInventoryTab = tabName;

    // Limpar campo de pesquisa ao trocar de aba
    searchInput.value = '';

    // Atualizar estado dos botões de aba
    const tabButtons = document.querySelectorAll('.inventory-tab-btn');
    tabButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.inventory === tabName) {
            btn.classList.add('active');
        }
    });

    // Resetar para filtro "Todos" quando trocar de aba
    filterBtns.forEach(btn => btn.classList.remove('active'));
    const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allFilterBtn) {
        allFilterBtn.classList.add('active');
    }

    // Limpar seleção de itens
    selectedItems.clear();

    // Aplicar filtro da aba atual
    applyCurrentFilter();

    // Atualizar estatísticas
    updateStatistics();

    // Ocultar ações em massa
    const bulkActions = document.getElementById('bulk-actions');
    if (bulkActions) {
        bulkActions.style.display = 'none';
    }
}

// Trocar categoria principal (Mercadorias / Não Comerciais)
function switchMainCategory(category) {
    // Atualizar variável global
    currentMainCategory = category;

    // Limpar campo de pesquisa ao trocar de categoria
    searchInput.value = '';

    // Atualizar estado dos botões de categoria principal
    const categoryButtons = document.querySelectorAll('.main-category-tab-btn');
    categoryButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.category === category) {
            btn.classList.add('active');
        }
    });

    // Mostrar/ocultar abas conforme categoria
    const inventoryTabsSt = document.getElementById('inventory-tabs-st');
    const inventoryTabsTipo = document.getElementById('inventory-tabs-tipo');
    const inventoryTabsImpDev = document.getElementById('inventory-tabs-impdev');

    if (category === 'mercadorias') {
        if (inventoryTabsSt) inventoryTabsSt.style.display = 'flex';
        if (inventoryTabsTipo) inventoryTabsTipo.style.display = 'none';
        if (inventoryTabsImpDev) inventoryTabsImpDev.style.display = 'none';
    } else if (category === 'nao-comerciais') {
        if (inventoryTabsSt) inventoryTabsSt.style.display = 'none';
        if (inventoryTabsTipo) inventoryTabsTipo.style.display = 'flex';
        if (inventoryTabsImpDev) inventoryTabsImpDev.style.display = 'none';
    } else if (category === 'operacoes-especiais') {
        if (inventoryTabsSt) inventoryTabsSt.style.display = 'none';
        if (inventoryTabsTipo) inventoryTabsTipo.style.display = 'none';
        if (inventoryTabsImpDev) inventoryTabsImpDev.style.display = 'flex';
    }

    // Resetar para filtro "Todos"
    filterBtns.forEach(btn => btn.classList.remove('active'));
    const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allFilterBtn) {
        allFilterBtn.classList.add('active');
    }

    // Limpar seleção de itens
    selectedItems.clear();

    // Aplicar filtro da categoria atual
    applyCurrentFilter();

    // Atualizar estatísticas
    updateStatistics();

    // Ocultar ações em massa
    const bulkActions = document.getElementById('bulk-actions');
    if (bulkActions) {
        bulkActions.style.display = 'none';
    }
}

// Trocar tipo de item (07, 08, 99) dentro de Não Comerciais
function switchTipoItem(tipoItem) {
    // Atualizar variável global
    currentTipoItem = tipoItem;

    // Limpar campo de pesquisa ao trocar de tipo
    searchInput.value = '';

    // Atualizar estado dos botões de tipo
    const tipoButtons = document.querySelectorAll('[data-tipo-item]');
    tipoButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tipoItem === tipoItem) {
            btn.classList.add('active');
        }
    });

    // Resetar para filtro "Todos"
    filterBtns.forEach(btn => btn.classList.remove('active'));
    const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allFilterBtn) {
        allFilterBtn.classList.add('active');
    }

    // Limpar seleção de itens
    selectedItems.clear();

    // Aplicar filtro do tipo atual
    applyCurrentFilter();

    // Atualizar estatísticas
    updateStatistics();

    // Ocultar ações em massa
    const bulkActions = document.getElementById('bulk-actions');
    if (bulkActions) {
        bulkActions.style.display = 'none';
    }
}

// Trocar sub-aba dentro de Operações Especiais
function switchSubImpDev(subtipo) {
    currentSubImpDev = subtipo;

    // Limpar campo de pesquisa ao trocar de subtipo
    searchInput.value = '';

    // Atualizar estado dos botões
    const impdevButtons = document.querySelectorAll('[data-sub-impdev]');
    impdevButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.subImpdev === subtipo) {
            btn.classList.add('active');
        }
    });

    // Resetar para filtro "Todos"
    filterBtns.forEach(btn => btn.classList.remove('active'));
    const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allFilterBtn) {
        allFilterBtn.classList.add('active');
    }

    // Limpar seleção de itens
    selectedItems.clear();

    // Aplicar filtro
    applyCurrentFilter();

    // Atualizar estatísticas
    updateStatistics();

    // Ocultar ações em massa
    const bulkActions = document.getElementById('bulk-actions');
    if (bulkActions) {
        bulkActions.style.display = 'none';
    }
}

// Atualizar cabeçalhos da tabela baseado no filtro ativo
function updateTableHeaders() {
    const activeBtn = document.querySelector('.filter-btn.active');
    const filter = activeBtn ? activeBtn.dataset.filter : 'all';
    const valorSemNfHeader = document.getElementById('valor-sem-nf-header');
    const actionsCols = document.querySelectorAll('.actions-col');

    if (valorSemNfHeader) {
        if (filter === 'ENTRADA_SEM_NF') {
            valorSemNfHeader.innerHTML = '(J) Valor Entradas<br>sem NF (H×I)';
        } else if (filter === 'SAIDA_SEM_NF') {
            valorSemNfHeader.innerHTML = '(J) Valor Saídas<br>sem NF (G×I)';
        } else {
            // Para: all, PRODUTOS_SEM_ALTERACAO, COM_CONVERSAO, AGRUPADOS, DELETADOS, COM_SIMILARIDADE
            valorSemNfHeader.innerHTML = '(J) Valor Documento<br>sem NF';
        }
    }

    // Mostrar/ocultar coluna de ações baseado no filtro
    if (actionsCols) {
        actionsCols.forEach(col => {
            col.style.display = filter === 'AGRUPADOS' ? '' : 'none';
        });
    }
}

// Renderizar tabela
function renderTable() {
    const tbody = document.getElementById('inventory-tbody');
    tbody.innerHTML = '';

    // Atualizar cabeçalhos baseado no filtro
    updateTableHeaders();

    // Encontrar índice real no inventoryData para cada item filtrado
    filteredData.forEach((item, filteredIndex) => {
        // Encontrar o índice real no inventoryData
        const realIndex = inventoryData.indexOf(item);

        const row = document.createElement('tr');

        if (item.deleted) {
            row.classList.add('deleted');
        }

        // Adicionar classe se estiver selecionado
        if (selectedItems.has(realIndex)) {
            row.classList.add('selected');
        }

        const statusClass = item.status === 'PRODUTOS_SEM_ALTERACAO' ? 'status-produtos_sem_alteracao' :
                          item.status === 'SAIDA_SEM_NF' ? 'status-saida_sem_nf' :
                          item.status === 'ENTRADA_SEM_NF' ? 'status-entrada_sem_nf' : 'status-deletados';

        const statusText = item.status === 'PRODUTOS_SEM_ALTERACAO' ? 'Sem Alteração' :
                          item.status === 'SAIDA_SEM_NF' ? 'Saída S/ NF' :
                          item.status === 'ENTRADA_SEM_NF' ? 'Entrada S/ NF' : item.status;

        const isChecked = selectedItems.has(realIndex) ? 'checked' : '';

        // Determinar o valor a exibir na coluna "Valor sem NF" baseado no status
        const valorSemNf = item.status === 'ENTRADA_SEM_NF'
            ? (item.valor_entradas_sem_nf || 0)
            : item.valor_saidas_sem_nf;

        // Criar indicador de conversão se houver
        let unidadeDisplay = item.unidade;
        let conversaoTooltip = '';
        if (item.tem_conversao && item.conversoes_aplicadas && item.conversoes_aplicadas.length > 0) {
            const conversoesTexto = item.conversoes_aplicadas.map(conv => {
                return `${conv.fonte}: ${conv.quantidade_original} ${conv.unidade_origem} → ${conv.quantidade_convertida.toFixed(2)} ${conv.unidade_destino} (fator: ${conv.fator})`;
            }).join('&#10;');
            conversaoTooltip = ` title="${conversoesTexto}"`;
            unidadeDisplay = `<span class="unidade-convertida"${conversaoTooltip}>${item.unidade} *</span>`;
        }

        // Criar badge de similaridade ou agrupamento
        let descricaoDisplay = item.descricao;
        if (item.tem_agrupamento) {
            // Buscar produtos que foram agrupados neste produto (mais confiável que o array codigos_agrupados)
            const produtosAgrupados = inventoryData
                .filter(p => p.agrupado && p.agrupado_em === item.codigo)
                .map(p => p.codigo);

            const qtdAgrupados = produtosAgrupados.length;
            const tooltipText = qtdAgrupados > 0
                ? `Agrupou os produtos: ${produtosAgrupados.join(', ')}`
                : 'Produto principal do agrupamento';
            descricaoDisplay += ` <span class="similarity-badge group-badge" title="${tooltipText}">📦 Agrupado (${qtdAgrupados})</span>`;
        } else if (item.agrupado && item.agrupado_em) {
            descricaoDisplay += ` <span class="similarity-badge grouped-badge" title="Agrupado em: ${item.agrupado_em}">📦→ ${item.agrupado_em}</span>`;
        } else if (produtosComSimilaridade.has(item.codigo)) {
            descricaoDisplay += ' <span class="similarity-badge" title="Produto com similaridade detectada">🔗</span>';
        }

        // Adicionar badge de item transferido manualmente
        if (item.transferido_manualmente && item.transferencia_info) {
            const transInfo = item.transferencia_info;
            const tooltipTransf = `Transferido de &quot;${transInfo.origem}&quot; para &quot;${transInfo.destino}&quot;`;
            descricaoDisplay += ` <span class="badge-transferido" title="${tooltipTransf}"><span class="badge-transferido-icon">↔️</span>Transf.</span>`;
            row.classList.add('item-transferido');
        }

        // Adicionar badge de transferências recebidas (destino de Operações Especiais)
        if (item.transferencias_recebidas && item.transferencias_recebidas.length > 0) {
            const categLabels = { 'importacao': 'Importação', 'devolucao': 'Devolução', 'outras': 'Outras', 'transferencia': 'Transferência', 'uso_consumo': 'Uso/Consumo', 'remessa_retorno': 'Remessa/Retorno' };
            const linhas = item.transferencias_recebidas.map(t => {
                const catLabel = categLabels[t.categoria_origem] || t.categoria_origem || 'N/A';
                return `${t.codigo_origem} (${catLabel}) - Qtd: ${t.qtd_entrada}`;
            });
            const tooltipReceb = `Transferências recebidas:\n${linhas.join('\n')}`;
            descricaoDisplay += ` <span class="badge-recebido" title="${tooltipReceb.replace(/"/g, '&quot;')}">📥 Receb. (${item.transferencias_recebidas.length})</span>`;
        }

        // Adicionar badge de evento fiscal (nota cancelada, desconhecimento, etc.)
        if (item.tem_evento_fiscal) {
            descricaoDisplay += ` <span class="badge-evento-fiscal" title="Este produto possui nota(s) com evento fiscal (Cancelamento, Desconhecimento ou Operação não Realizada). Verifique no menu Análise de Notas.">⚠️ Evento NF</span>`;
        }

        // Verificar se deve mostrar coluna de ações (filtro AGRUPADOS ativo)
        const activeBtn = document.querySelector('.filter-btn.active');
        const showActions = activeBtn && activeBtn.dataset.filter === 'AGRUPADOS';

        // Criar botão de desagrupar se aplicável
        let actionsCell = '';
        if (showActions) {
            if (item.tem_agrupamento) {
                // Produto principal - botão para desagrupar todos
                actionsCell = `<td class="actions-col"><button class="btn btn-warning btn-sm" onclick="ungroupProducts('${item.codigo}')">🔓 Desagrupar Todos</button></td>`;
            } else if (item.agrupado && item.agrupado_em) {
                // Produto secundário - botão para remover apenas este do grupo
                actionsCell = `<td class="actions-col"><button class="btn btn-secondary btn-sm" onclick="removeFromGroup('${item.codigo}', '${item.agrupado_em}')">🔓 Remover do Grupo</button></td>`;
            } else {
                actionsCell = `<td class="actions-col"></td>`;
            }
        }

        // Criar badge ST
        const classificacaoSt = item.classificacao_st || 'NAO_ST';
        let stBadge = '';
        if (classificacaoSt === 'ST_PURO') {
            stBadge = `<span class="st-badge st-puro" title="Todas operações com ST">ST</span>`;
        } else if (classificacaoSt === 'ST_MISTO') {
            stBadge = `<span class="st-badge st-misto" title="Operações mistas (ST e não-ST)">Misto</span>`;
        } else {
            stBadge = `<span class="st-badge st-nao" title="Nenhuma operação com ST">N-ST</span>`;
        }

        row.innerHTML = `
            <td class="checkbox-col"><input type="checkbox" class="row-checkbox" data-index="${realIndex}" ${isChecked} onchange="toggleItemSelection(${realIndex}, this.checked)"></td>
            <td><a href="javascript:void(0)" class="product-code-link" data-codigo="${item.codigo}" data-descricao="${(item.descricao || '').replace(/"/g, '&quot;')}" data-unidade="${item.unidade}" data-categoria="${item.categoria_especial || ''}">${item.codigo}</a></td>
            <td style="text-align: left;">${descricaoDisplay}</td>
            <td>${unidadeDisplay}</td>
            <td>${stBadge}</td>
            <td>${formatNumber(item.estoque_inicial)}</td>
            <td>${formatNumber(item.estoque_final)}</td>
            <td>${formatNumber(item.entrada_com_nf)}</td>
            <td>${formatNumber(item.saida_com_nf)}</td>
            <td>${formatNumber(item.mercadoria_disponivel)}</td>
            <td>${formatNumber(item.saida_apurada)}</td>
            <td>${formatNumber(item.saida_sem_nf)}</td>
            <td>${formatNumber(item.entrada_sem_nf || 0)}</td>
            <td>${formatCurrency(item.preco_unitario)}${item.regra_preco ? ` <span class="regra-preco regra-${item.regra_preco.toLowerCase()}">(${item.regra_preco})</span>` : ''}</td>
            <td>${formatCurrency(valorSemNf)}</td>
            <td>${formatNumber(item.aliquota_icms)}%</td>
            <td>${formatCurrency(item.valor_icms)}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            ${actionsCell}
        `;

        tbody.appendChild(row);
    });

    // Atualizar estado do checkbox "selecionar todos"
    updateSelectAllCheckbox();

    // Adicionar event listeners para links de código de produto (event delegation)
    const productLinks = tbody.querySelectorAll('.product-code-link');
    productLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const codigo = this.getAttribute('data-codigo');
            const descricao = this.getAttribute('data-descricao');
            const unidade = this.getAttribute('data-unidade');
            const categoriaItem = this.getAttribute('data-categoria') || '';
            console.log('Clique no produto:', codigo, descricao, unidade, 'categoria:', categoriaItem);
            openSalesModal(codigo, descricao, unidade, categoriaItem);
        });
    });

    // Atualizar linha de totais
    updateTotalsRow();

    // Atualizar legenda do preço unitário
    updateLegendaPreco();
}

// Atualizar linha de totais no rodapé da tabela
function updateTotalsRow() {
    const tfoot = document.getElementById('inventory-tfoot');
    if (!tfoot) return;

    if (!filteredData || filteredData.length === 0) {
        tfoot.style.display = 'none';
        return;
    }

    const totals = {
        valor_sem_nf: 0,
        valor_icms: 0
    };

    filteredData.forEach(item => {
        totals.valor_sem_nf += item.status === 'ENTRADA_SEM_NF'
            ? (item.valor_entradas_sem_nf || 0)
            : (item.valor_saidas_sem_nf || 0);
        totals.valor_icms += item.valor_icms || 0;
    });

    const showActions = document.querySelector('.filter-btn.active')?.dataset?.filter === 'AGRUPADOS';

    tfoot.innerHTML = `
        <tr class="totals-row">
            <td class="checkbox-col"></td>
            <td colspan="3"><strong>TOTAL</strong></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td></td>
            <td><strong>${formatCurrency(totals.valor_sem_nf)}</strong></td>
            <td></td>
            <td><strong>${formatCurrency(totals.valor_icms)}</strong></td>
            <td></td>
            ${showActions ? '<td class="actions-col"></td>' : ''}
        </tr>
    `;
    tfoot.style.display = '';
}

// Atualizar legenda do critério de preço unitário
function updateLegendaPreco() {
    // Verificar se o container da legenda já existe
    let legendaContainer = document.getElementById('legenda-preco-container');

    // Se não existir, criar após a tabela
    if (!legendaContainer) {
        const tableContainer = document.querySelector('.table-container');
        if (tableContainer) {
            legendaContainer = document.createElement('div');
            legendaContainer.id = 'legenda-preco-container';
            legendaContainer.className = 'legenda-preco-container';
            tableContainer.parentNode.insertBefore(legendaContainer, tableContainer.nextSibling);
        }
    }

    if (legendaContainer) {
        // Contar quantos produtos de cada regra existem
        const activeData = inventoryData.filter(item => !item.deleted && !item.agrupado);
        const countV = activeData.filter(item => item.regra_preco === 'V').length;
        const countC = activeData.filter(item => item.regra_preco === 'C').length;
        const countE = activeData.filter(item => item.regra_preco === 'E').length;
        const countI = activeData.filter(item => item.regra_preco === 'I').length;

        legendaContainer.innerHTML = `
            <div class="legenda-preco-title">LEGENDA - Critério de Formação do Preço Unitário:</div>
            <div class="legenda-preco-items">
                <div class="legenda-preco-item">
                    <span class="regra-preco regra-v">(V)</span>
                    <span class="legenda-preco-desc">Média ponderada dos valores de VENDA (saídas)</span>
                    <span class="legenda-preco-count">${countV} produto(s)</span>
                </div>
                <div class="legenda-preco-item">
                    <span class="regra-preco regra-c">(C)</span>
                    <span class="legenda-preco-desc">Média ponderada dos valores de COMPRA (entradas) + 30%</span>
                    <span class="legenda-preco-count">${countC} produto(s)</span>
                </div>
                <div class="legenda-preco-item">
                    <span class="regra-preco regra-e">(E)</span>
                    <span class="legenda-preco-desc">Valor declarado no Estoque Final (H010) + 30%</span>
                    <span class="legenda-preco-count">${countE} produto(s)</span>
                </div>
                <div class="legenda-preco-item">
                    <span class="regra-preco regra-i">(I)</span>
                    <span class="legenda-preco-desc">Valor declarado no Estoque Inicial (H010) + 30%</span>
                    <span class="legenda-preco-count">${countI} produto(s)</span>
                </div>
            </div>
        `;
    }
}

// Deletar item
function deleteItem(index) {
    if (confirm('Deseja realmente deletar este item?')) {
        inventoryData[index].deleted = true;
        inventoryData[index].original_status = inventoryData[index].status;
        inventoryData[index].status = 'DELETADOS';

        // Atualizar filtro
        applyCurrentFilter();
        updateStatistics();
    }
}

// Restaurar item
function restoreItem(index) {
    if (confirm('Deseja restaurar este item?')) {
        inventoryData[index].deleted = false;
        inventoryData[index].status = inventoryData[index].original_status || 'PRODUTOS_SEM_ALTERACAO';

        // Atualizar filtro
        applyCurrentFilter();
        updateStatistics();
    }
}

// ======== Funções de Seleção Múltipla ========

// Toggle seleção de um item individual
function toggleItemSelection(index, isSelected) {
    if (isSelected) {
        selectedItems.add(index);
    } else {
        selectedItems.delete(index);
    }
    updateBulkActionsUI();
    updateSelectAllCheckbox();
}

// Atualizar UI dos botões de ação em massa
function updateBulkActionsUI() {
    const bulkActions = document.getElementById('bulk-actions');
    const selectedCount = document.getElementById('selected-count');
    const bulkDeleteBtn = document.getElementById('bulk-delete-btn');
    const bulkRestoreBtn = document.getElementById('bulk-restore-btn');

    if (selectedItems.size > 0) {
        bulkActions.style.display = 'flex';
        selectedCount.textContent = `${selectedItems.size} ${selectedItems.size === 1 ? 'item selecionado' : 'itens selecionados'}`;

        // Verificar se há itens deletados ou não deletados na seleção
        let hasDeleted = false;
        let hasNotDeleted = false;
        selectedItems.forEach(index => {
            if (inventoryData[index].deleted) {
                hasDeleted = true;
            } else {
                hasNotDeleted = true;
            }
        });

        // Mostrar botões apropriados
        bulkDeleteBtn.style.display = hasNotDeleted ? 'inline-block' : 'none';
        bulkRestoreBtn.style.display = hasDeleted ? 'inline-block' : 'none';
    } else {
        bulkActions.style.display = 'none';
    }
}

// Atualizar estado do checkbox "selecionar todos"
function updateSelectAllCheckbox() {
    const selectAllCheckbox = document.getElementById('select-all-checkbox');
    if (!selectAllCheckbox) return;

    const visibleIndices = getVisibleItemIndices();

    if (visibleIndices.length === 0) {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = false;
        return;
    }

    const selectedVisible = visibleIndices.filter(index => selectedItems.has(index));

    if (selectedVisible.length === 0) {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = false;
    } else if (selectedVisible.length === visibleIndices.length) {
        selectAllCheckbox.checked = true;
        selectAllCheckbox.indeterminate = false;
    } else {
        selectAllCheckbox.checked = false;
        selectAllCheckbox.indeterminate = true;
    }
}

// Obter índices dos itens visíveis atualmente
function getVisibleItemIndices() {
    const indices = [];
    filteredData.forEach(item => {
        const realIndex = inventoryData.indexOf(item);
        if (realIndex !== -1) {
            indices.push(realIndex);
        }
    });
    return indices;
}

// Selecionar/Deselecionar todos os itens visíveis
function toggleSelectAll(isSelected) {
    const visibleIndices = getVisibleItemIndices();

    if (isSelected) {
        visibleIndices.forEach(index => selectedItems.add(index));
    } else {
        visibleIndices.forEach(index => selectedItems.delete(index));
    }

    renderTable();
    updateBulkActionsUI();
}

// Deletar itens selecionados
function deleteSelectedItems() {
    const itemsToDelete = Array.from(selectedItems).filter(index => !inventoryData[index].deleted);

    if (itemsToDelete.length === 0) {
        showMessage('Nenhum item não-deletado selecionado', 'error');
        return;
    }

    if (confirm(`Deseja realmente deletar ${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'item' : 'itens'}?`)) {
        itemsToDelete.forEach(index => {
            inventoryData[index].deleted = true;
            inventoryData[index].original_status = inventoryData[index].status;
            inventoryData[index].status = 'DELETADOS';
        });

        // Limpar seleção
        selectedItems.clear();

        // Atualizar UI
        applyCurrentFilter();
        updateStatistics();
        updateBulkActionsUI();

        showMessage(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'item deletado' : 'itens deletados'} com sucesso!`, 'success');
    }
}

// Restaurar itens selecionados
function restoreSelectedItems() {
    const itemsToRestore = Array.from(selectedItems).filter(index => inventoryData[index].deleted);

    if (itemsToRestore.length === 0) {
        showMessage('Nenhum item deletado selecionado', 'error');
        return;
    }

    if (confirm(`Deseja restaurar ${itemsToRestore.length} ${itemsToRestore.length === 1 ? 'item' : 'itens'}?`)) {
        itemsToRestore.forEach(index => {
            inventoryData[index].deleted = false;
            inventoryData[index].status = inventoryData[index].original_status || 'PRODUTOS_SEM_ALTERACAO';
        });

        // Limpar seleção
        selectedItems.clear();

        // Atualizar UI
        applyCurrentFilter();
        updateStatistics();
        updateBulkActionsUI();

        showMessage(`${itemsToRestore.length} ${itemsToRestore.length === 1 ? 'item restaurado' : 'itens restaurados'} com sucesso!`, 'success');
    }
}

// Limpar seleção
function clearSelection() {
    selectedItems.clear();
    renderTable();
    updateBulkActionsUI();
}

// Event listeners para ações em massa
document.addEventListener('DOMContentLoaded', function() {
    // Checkbox "Selecionar todos"
    const selectAllCheckbox = document.getElementById('select-all-checkbox');
    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', function() {
            toggleSelectAll(this.checked);
        });
    }

    // Botões exportar notas em lote
    const batchNotesPdfBtn = document.getElementById('batch-notes-pdf-btn');
    if (batchNotesPdfBtn) {
        batchNotesPdfBtn.addEventListener('click', () => exportBatchNotes('pdf'));
    }
    const batchNotesExcelBtn = document.getElementById('batch-notes-excel-btn');
    if (batchNotesExcelBtn) {
        batchNotesExcelBtn.addEventListener('click', () => exportBatchNotes('excel'));
    }

    // Botão deletar selecionados
    const bulkDeleteBtn = document.getElementById('bulk-delete-btn');
    if (bulkDeleteBtn) {
        bulkDeleteBtn.addEventListener('click', deleteSelectedItems);
    }

    // Botão restaurar selecionados
    const bulkRestoreBtn = document.getElementById('bulk-restore-btn');
    if (bulkRestoreBtn) {
        bulkRestoreBtn.addEventListener('click', restoreSelectedItems);
    }

    // Botão limpar seleção
    const clearSelectionBtn = document.getElementById('clear-selection-btn');
    if (clearSelectionBtn) {
        clearSelectionBtn.addEventListener('click', clearSelection);
    }

    // Botão de transferência - toggle dropdown
    const transferBtn = document.getElementById('transfer-btn');
    if (transferBtn) {
        transferBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            const options = document.getElementById('transfer-options');
            options.classList.toggle('show');
            // Atualizar opções baseado no contexto atual
            updateTransferOptions();
        });
    }

    // Fechar dropdown ao clicar fora
    document.addEventListener('click', function(e) {
        const dropdown = document.getElementById('transfer-dropdown');
        const options = document.getElementById('transfer-options');
        if (dropdown && !dropdown.contains(e.target)) {
            options.classList.remove('show');
        }
    });
});

// Mapa de itens transferidos (código -> info da transferência)
let itensTransferidos = {};
let historicoTransferenciasData = [];

// Atualizar opções de transferência baseado no contexto atual
function updateTransferOptions() {
    const optionsContainer = document.getElementById('transfer-options');
    if (!optionsContainer) return;

    optionsContainer.innerHTML = '';

    // Definir todas as opções possíveis
    const opcoesNaoComerciais = [
        { id: '07', nome: 'Uso/Consumo (07)', icon: '📦' },
        { id: '08', nome: 'Imobilizado (08)', icon: '🏭' },
        { id: '09', nome: 'Serviços (09)', icon: '🔧' },
        { id: '99', nome: 'Outras (99)', icon: '📋' },
        { id: 'divergencia', nome: 'Divergências (0200 vs C170)', icon: '⚠️' },
        { id: 'mercadoria', nome: 'Mercadorias', icon: '🛒' }
    ];

    const opcoesST = [
        { id: 'st_nao_st', nome: 'Inv. Não-ST', icon: '📗' },
        { id: 'st_puro', nome: 'Inv. ST Puro', icon: '📕' },
        { id: 'st_misto', nome: 'Inv. ST Misto', icon: '📙' }
    ];

    // Mapa: aba ativa → id da opção ST a excluir
    const stTabToId = { 'nao-st': 'st_nao_st', 'st-puro': 'st_puro', 'st-misto': 'st_misto' };

    const todasOpcoes = [...opcoesNaoComerciais, ...opcoesST];

    let opcoesDisponiveis = [];

    if (currentMainCategory === 'mercadorias') {
        // Em Mercadorias: Não Comerciais + abas ST (excluindo a aba ST atual)
        const stAtual = stTabToId[currentInventoryTab] || '';
        opcoesDisponiveis = opcoesNaoComerciais.filter(op => op.id !== 'mercadoria')
            .concat(opcoesST.filter(op => op.id !== stAtual));
    } else if (currentMainCategory === 'nao-comerciais') {
        // Em Não Comerciais: pode transferir para outros Não Comerciais + Mercadorias
        // Excluir a categoria atual
        opcoesDisponiveis = todasOpcoes.filter(op => {
            if (currentTipoItem === 'divergencia' && op.id === 'divergencia') return false;
            if (currentTipoItem === op.id) return false;
            return true;
        });
    } else if (currentMainCategory === 'operacoes-especiais') {
        // Em Operações Especiais: transferir para qualquer destino com busca de produto
        opcoesDisponiveis = todasOpcoes;
    }

    // Criar elementos de opção
    opcoesDisponiveis.forEach(opcao => {
        const div = document.createElement('div');
        div.className = 'transfer-option';
        div.innerHTML = `<span class="transfer-option-icon">${opcao.icon}</span>${opcao.nome}`;
        div.addEventListener('click', function() {
            if (currentMainCategory === 'operacoes-especiais') {
                // Abrir modal de busca para selecionar produto destino
                abrirModalTransferenciaImpDev(opcao.id, opcao.nome);
            } else {
                transferirItens(opcao.id, opcao.nome);
            }
            document.getElementById('transfer-options').classList.remove('show');
        });
        optionsContainer.appendChild(div);
    });
}

// Função para transferir itens selecionados
async function transferirItens(destino, destinoNome) {
    if (selectedItems.size === 0) {
        showMessage('Nenhum item selecionado', 'error');
        return;
    }

    // Obter códigos dos itens selecionados
    const codigos = [];
    selectedItems.forEach(index => {
        if (inventoryData[index]) {
            codigos.push(inventoryData[index].codigo);
        }
    });

    if (codigos.length === 0) {
        showMessage('Nenhum item válido selecionado', 'error');
        return;
    }

    // Confirmar transferência
    const confirmar = confirm(`Deseja transferir ${codigos.length} item(s) para "${destinoNome}"?\n\nTodos os dados (entradas, saídas, estoques, valores) serão movidos.`);
    if (!confirmar) return;

    // Determinar origem atual
    let origem = '';
    if (currentMainCategory === 'mercadorias') {
        // Incluir a aba ST na origem
        const stMap = {
            'nao-st': 'Mercadorias (Não-ST)',
            'st-puro': 'Mercadorias (ST Puro)',
            'st-misto': 'Mercadorias (ST Misto)'
        };
        origem = stMap[currentInventoryTab] || 'Mercadorias';
    } else if (currentMainCategory === 'nao-comerciais') {
        const origemMap = {
            '07': 'Uso/Consumo (07)',
            '08': 'Imobilizado (08)',
            '09': 'Serviços (09)',
            '99': 'Outras (99)',
            'divergencia': 'Divergências (0200 vs C170)'
        };
        origem = origemMap[currentTipoItem] || 'Não Comerciais';
    } else if (currentMainCategory === 'operacoes-especiais') {
        const origemMap = {
            'importacao': 'Importação',
            'devolucao': 'Devolução de Venda',
            'outras': 'Outras Entradas',
            'transferencia': 'Transferência',
            'uso_consumo': 'Uso/Consumo',
            'remessa_retorno': 'Remessa/Retorno'
        };
        origem = origemMap[currentSubImpDev] || 'Operações Especiais';
    }

    try {
        // Chamar endpoint de transferência
        const response = await fetch('/transfer-items', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                codigos: codigos,
                destino: destino,
                origem: origem
            })
        });

        const data = await response.json();

        if (data.success) {
            // Atualizar os itens no inventoryData
            selectedItems.forEach(index => {
                if (inventoryData[index]) {
                    const item = inventoryData[index];

                    // Salvar informação de transferência
                    itensTransferidos[item.codigo] = {
                        origem: origem,
                        destino: destinoNome,
                        data: new Date().toLocaleString('pt-BR')
                    };

                    // Salvar estado anterior ANTES de alterar
                    item.tipo_item_anterior = item.tipo_item;
                    item.tipo_item_origem_anterior = item.tipo_item_origem;
                    item.divergencia_tipo_cfop_anterior = item.divergencia_tipo_cfop || false;
                    item.classificacao_st_anterior = item.classificacao_st;
                    item.status_anterior = item.status;

                    // Atualizar tipo_item ou classificação ST
                    if (data.is_st_reclassification) {
                        // Reclassificação entre sub-inventários ST (continua mercadoria)
                        item.classificacao_st = data.classificacao_st_nova;
                        item.tipo_item = '00';
                        item.divergencia_tipo_cfop = false;
                    } else if (data.is_mercadoria) {
                        item.tipo_item = '00';
                        item.divergencia_tipo_cfop = false;
                    } else if (data.is_divergencia) {
                        item.divergencia_tipo_cfop = true;
                    } else {
                        item.tipo_item = data.tipo_item_novo;
                        item.divergencia_tipo_cfop = false;
                    }

                    // Marcar como transferido manualmente
                    item.tipo_item_origem = 'MANUAL';
                    item.transferido_manualmente = true;
                    item.transferencia_info = {
                        origem: origem,
                        destino: destinoNome,
                        data: new Date().toISOString(),
                        historico_id: data.historico ? data.historico.id : null
                    };
                }
            });

            // Limpar seleção
            clearSelection();

            // Atualizar tabela e estatísticas
            applyCurrentFilter();
            updateStatistics();

            // Mostrar botão de histórico de movimentações
            const historicoBtn = document.getElementById('historico-transferencias-btn');
            if (historicoBtn) {
                historicoBtn.style.display = 'inline-flex';
            }

            showMessage(`${data.transferidos} item(s) transferido(s) para "${destinoNome}"`, 'success');
        } else {
            showMessage(data.error || 'Erro ao transferir itens', 'error');
        }
    } catch (error) {
        console.error('Erro ao transferir:', error);
        showMessage('Erro ao transferir itens: ' + error.message, 'error');
    }
}

// =============================================================
// TRANSFERÊNCIA DE OPERAÇÕES ESPECIAIS COM BUSCA DE PRODUTO
// =============================================================
let transferImpDevDestino = '';
let transferImpDevDestinoNome = '';
let transferImpDevProdutoSelecionado = null;

function abrirModalTransferenciaImpDev(destino, destinoNome) {
    if (selectedItems.size === 0) {
        showMessage('Nenhum item selecionado', 'error');
        return;
    }

    transferImpDevDestino = destino;
    transferImpDevDestinoNome = destinoNome;
    transferImpDevProdutoSelecionado = null;

    // Atualizar info do modal
    document.getElementById('transfer-dest-label').textContent = destinoNome;
    document.getElementById('transfer-selected-count').textContent = selectedItems.size;
    document.getElementById('confirmar-transferencia-btn').disabled = true;
    document.getElementById('transfer-search-input').value = '';

    // Preencher lista de produtos disponíveis (excluindo itens de importação/devolução)
    filtrarProdutosTransferencia();

    // Mostrar modal
    document.getElementById('transfer-search-modal').style.display = 'flex';
    document.getElementById('transfer-search-input').focus();
}

function fecharModalTransferenciaImpDev() {
    document.getElementById('transfer-search-modal').style.display = 'none';
    transferImpDevProdutoSelecionado = null;
}

function filtrarProdutosTransferencia() {
    const busca = (document.getElementById('transfer-search-input').value || '').toLowerCase().trim();
    const tbody = document.getElementById('transfer-search-results');

    // Listar produtos que NÃO são de importação/devolução (candidatos a destino)
    const candidatos = inventoryData.filter(item => {
        const catEsp = item.categoria_especial || '';
        if (catEsp !== '') return false; // Excluir itens que já são importação/devolução
        if (item.deleted) return false;
        if (busca) {
            const codigo = (item.codigo || '').toLowerCase();
            const descricao = (item.descricao || '').toLowerCase();
            return codigo.includes(busca) || descricao.includes(busca);
        }
        return true;
    });

    // Determinar categoria atual de cada item
    const getCategoria = (item) => {
        const tipo = item.tipo_item || '';
        if (tipo === '07') return 'Uso/Consumo (07)';
        if (tipo === '08') return 'Imobilizado (08)';
        if (tipo === '09') return 'Serviços (09)';
        if (tipo === '99') return 'Outras (99)';
        return 'Mercadorias';
    };

    // Limitar a 50 resultados para performance
    const mostrar = candidatos.slice(0, 50);

    tbody.innerHTML = mostrar.length === 0
        ? '<tr><td colspan="5" style="text-align:center;padding:20px;color:#6c757d;">Nenhum produto encontrado</td></tr>'
        : mostrar.map((item, i) => {
            const idx = inventoryData.indexOf(item);
            const selecionado = transferImpDevProdutoSelecionado === idx;
            return `<tr class="${selecionado ? 'selected-row' : ''}" style="cursor:pointer;" onclick="selecionarProdutoTransferencia(${idx})">
                <td style="text-align:center;"><input type="radio" name="transfer-dest-product" ${selecionado ? 'checked' : ''} /></td>
                <td>${item.codigo}</td>
                <td>${item.descricao || ''}</td>
                <td>${item.unidade || ''}</td>
                <td>${getCategoria(item)}</td>
            </tr>`;
        }).join('');
}

function selecionarProdutoTransferencia(index) {
    transferImpDevProdutoSelecionado = index;
    document.getElementById('confirmar-transferencia-btn').disabled = false;
    filtrarProdutosTransferencia(); // Re-render para atualizar seleção visual
}

async function confirmarTransferenciaImpDev() {
    if (transferImpDevProdutoSelecionado === null) {
        showMessage('Selecione um produto de destino', 'error');
        return;
    }

    const produtoDestino = inventoryData[transferImpDevProdutoSelecionado];
    if (!produtoDestino) {
        showMessage('Produto de destino inválido', 'error');
        return;
    }

    // Coletar itens selecionados (de Operações Especiais)
    const itensOrigem = [];
    selectedItems.forEach(index => {
        if (inventoryData[index]) {
            itensOrigem.push({ index, item: inventoryData[index] });
        }
    });

    if (itensOrigem.length === 0) {
        showMessage('Nenhum item válido selecionado', 'error');
        return;
    }

    // Alerta de duplicação: verificar se algum item já foi transferido
    const jaTransferidos = itensOrigem.filter(i => i.item.transferido_manualmente);
    if (jaTransferidos.length > 0) {
        const codsDup = jaTransferidos.map(i => i.item.codigo).join(', ');
        if (!confirm(`⚠️ ${jaTransferidos.length} produto(s) já foram transferidos anteriormente:\n${codsDup}\n\nDeseja continuar mesmo assim?`)) return;
    }

    const codigosOrigem = itensOrigem.map(i => i.item.codigo).join(', ');
    const confirmar = confirm(
        `Transferir ${itensOrigem.length} item(s) para:\n\n` +
        `Produto: ${produtoDestino.codigo} - ${produtoDestino.descricao}\n` +
        `Destino: ${transferImpDevDestinoNome}\n\n` +
        `As quantidades de entrada serão somadas ao produto de destino.`
    );
    if (!confirmar) return;

    // Determinar origem
    const origemMap = { 'importacao': 'Importação', 'devolucao': 'Devolução de Venda', 'outras': 'Outras Entradas', 'transferencia': 'Transferência', 'uso_consumo': 'Uso/Consumo', 'remessa_retorno': 'Remessa/Retorno' };
    const origem = origemMap[currentSubImpDev] || 'Operações Especiais';

    try {
        // Registrar no backend
        const response = await fetch('/transfer-items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                codigos: itensOrigem.map(i => i.item.codigo),
                destino: transferImpDevDestino,
                origem: origem
            })
        });

        const data = await response.json();

        if (data.success) {
            // Somar quantidades ao produto destino
            itensOrigem.forEach(({ index, item }) => {
                // Quantidade de entrada do item de importação/devolução
                const qtdEntrada = item.qtd_entrada_planilha || item.entrada_com_nf || item.qtd_entrada || 0;
                const valorEntrada = item.valor_total_entrada_sped || 0;

                produtoDestino.qtd_entrada_planilha = (produtoDestino.qtd_entrada_planilha || 0) + qtdEntrada;
                produtoDestino.qtd_entrada_total = (produtoDestino.qtd_entrada_total || 0) + qtdEntrada;
                produtoDestino.qtd_entrada = (produtoDestino.qtd_entrada || 0) + qtdEntrada;
                produtoDestino.entrada_com_nf = (produtoDestino.entrada_com_nf || 0) + qtdEntrada;
                produtoDestino.valor_total_entrada_sped = (produtoDestino.valor_total_entrada_sped || 0) + valorEntrada;

                // Registrar no destino ANTES de alterar o item origem
                if (!produtoDestino.transferencias_recebidas) {
                    produtoDestino.transferencias_recebidas = [];
                }
                produtoDestino.transferencias_recebidas.push({
                    codigo_origem: item.codigo,
                    categoria_origem: item.categoria_especial || '',
                    qtd_entrada: item.qtd_entrada_planilha || 0,
                    valor_entrada: item.valor_total_entrada_sped || 0,
                    data: new Date().toISOString()
                });

                // Salvar estado anterior e marcar como transferido
                item.status_anterior = item.status;
                item.transferido_manualmente = true;
                item.transferencia_info = {
                    origem: origem,
                    destino: `${transferImpDevDestinoNome} → ${produtoDestino.codigo} - ${produtoDestino.descricao}`,
                    data: new Date().toISOString(),
                    produto_destino: produtoDestino.codigo,
                    historico_id: data.historico ? data.historico.id : null
                };
                item.status = 'TRANSFERIDO';

                // Salvar no histórico local
                itensTransferidos[item.codigo] = {
                    origem: origem,
                    destino: `${transferImpDevDestinoNome} → ${produtoDestino.codigo}`,
                    data: new Date().toLocaleString('pt-BR')
                };
            });

            // Recalcular campos do produto destino (mesma lógica do backend)
            recalcularProdutoAposTransferencia(produtoDestino);

            // Fechar modal e atualizar
            fecharModalTransferenciaImpDev();
            clearSelection();
            applyCurrentFilter();
            updateStatistics();

            // Mostrar botão de histórico de movimentações
            const historicoBtn = document.getElementById('historico-transferencias-btn');
            if (historicoBtn) {
                historicoBtn.style.display = 'inline-flex';
            }

            showMessage(
                `${itensOrigem.length} item(s) transferido(s) para ${produtoDestino.codigo} - ${produtoDestino.descricao} (${transferImpDevDestinoNome})`,
                'success'
            );
        } else {
            showMessage(data.error || 'Erro ao transferir itens', 'error');
        }
    } catch (error) {
        console.error('Erro ao transferir:', error);
        showMessage('Erro ao transferir itens: ' + error.message, 'error');
    }
}

// Recalcular campos derivados de um produto após receber transferência
// (reproduz a lógica do backend inventory_manager.py linhas 860-974)
function recalcularProdutoAposTransferencia(prod) {
    const estoqueInicial = prod.estoque_inicial || 0;
    const qtdEntradaSped = prod.qtd_entrada_sped || 0;
    const qtdEntradaPlanilha = prod.qtd_entrada_planilha || 0;
    const qtdSaidaPlanilha = prod.qtd_saida_planilha || 0;
    const estoqueFinal = prod.estoque_final || 0;

    // Entrada com NF = SPED + Planilha (inclui transferências já somadas)
    prod.entrada_com_nf = qtdEntradaSped + qtdEntradaPlanilha;
    prod.saida_com_nf = qtdSaidaPlanilha;

    // Totais
    prod.qtd_entrada_total = qtdEntradaSped + qtdEntradaPlanilha;
    prod.qtd_entrada = prod.qtd_entrada_total;

    // Mercadoria disponível
    prod.mercadoria_disponivel = estoqueInicial + qtdEntradaSped + qtdEntradaPlanilha;

    // Estoque calculado (esperado)
    const estoqueCalculado = estoqueInicial + qtdEntradaSped + qtdEntradaPlanilha - qtdSaidaPlanilha;
    prod.qtd_calculada = estoqueCalculado;

    // Diferença entre estoque REAL (SPED final) e ESPERADO
    const diferenca = estoqueFinal - estoqueCalculado;

    // Saída apurada
    prod.saida_apurada = prod.mercadoria_disponivel - estoqueFinal;

    // Classificar entrada_sem_nf / saida_sem_nf (mutuamente exclusivos)
    const tolerancia = 0.01;
    if (diferenca > tolerancia) {
        prod.entrada_sem_nf = Math.abs(diferenca);
        prod.saida_sem_nf = 0;
    } else if (diferenca < -tolerancia) {
        prod.saida_sem_nf = Math.abs(diferenca);
        prod.entrada_sem_nf = 0;
    } else {
        prod.entrada_sem_nf = 0;
        prod.saida_sem_nf = 0;
    }

    // Recalcular valores monetários
    const preco = prod.preco_unitario || 0;
    prod.valor_saidas_sem_nf = prod.saida_sem_nf * preco;
    prod.valor_entradas_sem_nf = prod.entrada_sem_nf * preco;

    // Recalcular ICMS
    const aliquota = prod.aliquota_icms || 0;
    if (prod.entrada_sem_nf > tolerancia) {
        prod.valor_icms = prod.entrada_sem_nf * preco * (aliquota / 100);
    } else if (prod.saida_sem_nf > tolerancia) {
        prod.valor_icms = prod.valor_saidas_sem_nf * (aliquota / 100);
    } else {
        prod.valor_icms = 0;
    }

    // Valor calculado
    if (prod.qtd_calculada > 0 && (prod.valor_unit_sped || 0) > 0) {
        prod.valor_calculado = prod.qtd_calculada * prod.valor_unit_sped;
    } else {
        prod.valor_calculado = 0;
    }

    // Diferença de valor
    prod.diferenca_quantidade = diferenca;
    prod.diferenca_valor = (prod.valor_estoque_final_sped || 0) - prod.valor_calculado;

    // STATUS DINÂMICO
    if (prod.entrada_sem_nf > tolerancia) {
        prod.status = 'ENTRADA_SEM_NF';
    } else if (prod.saida_sem_nf > tolerancia) {
        prod.status = 'SAIDA_SEM_NF';
    } else {
        prod.status = 'PRODUTOS_SEM_ALTERACAO';
    }
}

// ==================== TRANSFERÊNCIA AUTOMÁTICA (códigos iguais) ====================

let autoTransferMatches = []; // [{impDevIdx, destinoIdx, impDevItem, destinoItem}]

function buscarProdutosCodigoIgual() {
    const subTab = currentSubImpDev;
    const subLabelMap = { 'importacao': 'Importação', 'devolucao': 'Devolução de Venda', 'outras': 'Outras Entradas', 'transferencia': 'Transferência', 'uso_consumo': 'Uso/Consumo', 'remessa_retorno': 'Remessa/Retorno' };
    const subLabel = subLabelMap[subTab] || 'Operações Especiais';

    // Itens da sub-aba ativa (não transferidos)
    const impDevItems = [];
    const outrosItems = [];
    inventoryData.forEach((item, idx) => {
        if (item.deleted || item.agrupado) return;
        const catEsp = item.categoria_especial || '';
        if (catEsp === subTab && !item.transferido_manualmente) {
            impDevItems.push({ idx, item });
        } else if (catEsp === '') {
            outrosItems.push({ idx, item });
        }
    });

    // Indexar outros por código
    const outroPorCodigo = {};
    outrosItems.forEach(({ idx, item }) => {
        const cod = item.codigo;
        if (!outroPorCodigo[cod]) outroPorCodigo[cod] = { idx, item };
    });

    // Encontrar matches
    autoTransferMatches = [];
    impDevItems.forEach(({ idx, item }) => {
        const match = outroPorCodigo[item.codigo];
        if (match) {
            autoTransferMatches.push({
                impDevIdx: idx,
                destinoIdx: match.idx,
                impDevItem: item,
                destinoItem: match.item,
                selecionado: !item.transferido_manualmente // desmarcado se já transferido
            });
        }
    });

    // Abrir modal
    document.getElementById('auto-transfer-subtab').textContent = subLabel;
    const summary = document.getElementById('auto-transfer-summary');
    summary.innerHTML = `<p><strong>Sub-aba:</strong> ${subLabel}</p>
        <p><strong>Produtos encontrados:</strong> ${autoTransferMatches.length} com código igual</p>
        <p><strong>Total na sub-aba:</strong> ${impDevItems.length} produto(s)</p>`;

    renderAutoTransferTable();

    document.getElementById('auto-transfer-modal').style.display = 'flex';
    document.getElementById('auto-transfer-confirm-btn').disabled = autoTransferMatches.length === 0;
}

function renderAutoTransferTable() {
    const tbody = document.getElementById('auto-transfer-tbody');
    if (autoTransferMatches.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:#64748b;">Nenhum produto com código igual encontrado.</td></tr>';
        return;
    }

    const categoriaNome = (item) => {
        const tipo = item.tipo_item || '';
        const map = { '00': 'Mercadorias', '07': 'Uso/Consumo', '08': 'Imobilizado', '09': 'Serviços', '99': 'Outras' };
        if (item.divergencia_tipo_cfop) return 'Divergência';
        return map[tipo] || 'Mercadorias';
    };

    tbody.innerHTML = autoTransferMatches.map((m, i) => {
        const jaTransf = m.impDevItem.transferido_manualmente;
        const tagTransf = jaTransf ? ' <span style="color:#ef4444;font-size:0.8em;">⚠ já transferido</span>' : '';
        const origemEvento = m.impDevItem.tem_evento_fiscal ? ' <span class="badge-evento-fiscal" title="Origem tem evento fiscal">⚠️</span>' : '';
        const destinoEvento = m.destinoItem.tem_evento_fiscal ? ' <span class="badge-evento-fiscal" title="Destino tem evento fiscal">⚠️</span>' : '';
        return `
        <tr style="cursor:pointer;${jaTransf ? 'opacity:0.6;' : ''}" onclick="toggleAutoTransferRow(${i})">
            <td><input type="checkbox" ${m.selecionado ? 'checked' : ''} onchange="toggleAutoTransferRow(${i})" onclick="event.stopPropagation()"></td>
            <td><strong>${m.impDevItem.codigo}</strong>${tagTransf}${origemEvento}</td>
            <td>${m.impDevItem.descricao}</td>
            <td style="text-align:right;">${formatNumber(m.impDevItem.qtd_entrada_planilha || m.impDevItem.entrada_com_nf || m.impDevItem.qtd_entrada || 0)}</td>
            <td>${m.destinoItem.descricao}${destinoEvento}</td>
            <td>${categoriaNome(m.destinoItem)}</td>
        </tr>`;
    }).join('');
}

function toggleAutoTransferRow(index) {
    autoTransferMatches[index].selecionado = !autoTransferMatches[index].selecionado;
    renderAutoTransferTable();
    // Atualizar checkbox "selecionar todos"
    const allChecked = autoTransferMatches.every(m => m.selecionado);
    const headerCb = document.querySelector('#auto-transfer-modal thead input[type="checkbox"]');
    const selectAllCb = document.getElementById('auto-transfer-select-all');
    if (headerCb) headerCb.checked = allChecked;
    if (selectAllCb) selectAllCb.checked = allChecked;
}

function toggleAutoTransferAll(checked) {
    autoTransferMatches.forEach(m => m.selecionado = checked);
    renderAutoTransferTable();
    const headerCb = document.querySelector('#auto-transfer-modal thead input[type="checkbox"]');
    const selectAllCb = document.getElementById('auto-transfer-select-all');
    if (headerCb) headerCb.checked = checked;
    if (selectAllCb) selectAllCb.checked = checked;
}

function fecharAutoTransferModal() {
    document.getElementById('auto-transfer-modal').style.display = 'none';
    autoTransferMatches = [];
}

async function executarTransferenciaAutomatica() {
    const selecionados = autoTransferMatches.filter(m => m.selecionado);
    if (selecionados.length === 0) {
        showMessage('Nenhum produto selecionado', 'error');
        return;
    }

    // Alerta de duplicação
    const jaTransf = selecionados.filter(m => m.impDevItem.transferido_manualmente);
    if (jaTransf.length > 0) {
        const codsDup = jaTransf.map(m => m.impDevItem.codigo).join(', ');
        if (!confirm(`⚠️ ${jaTransf.length} produto(s) já foram transferidos anteriormente:\n${codsDup}\n\nDeseja continuar mesmo assim?`)) return;
    }

    const confirmar = confirm(
        `Transferir ${selecionados.length} produto(s) automaticamente?\n\n` +
        `As quantidades de entrada serão somadas aos produtos de destino correspondentes.`
    );
    if (!confirmar) return;

    const origemMap = { 'importacao': 'Importação', 'devolucao': 'Devolução de Venda', 'outras': 'Outras Entradas', 'transferencia': 'Transferência', 'uso_consumo': 'Uso/Consumo', 'remessa_retorno': 'Remessa/Retorno' };
    const origem = origemMap[currentSubImpDev] || 'Operações Especiais';

    // Registrar no backend (todos os códigos de uma vez)
    try {
        const response = await fetch('/transfer-items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                codigos: selecionados.map(m => m.impDevItem.codigo),
                destino: 'mercadoria',
                origem: origem + ' (Automática)'
            })
        });
        const data = await response.json();

        if (!data.success) {
            showMessage(data.error || 'Erro ao registrar transferência', 'error');
            return;
        }

        // Aplicar transferência em cada par
        selecionados.forEach(({ impDevItem, destinoItem }) => {
            const qtdEntrada = impDevItem.qtd_entrada_planilha || impDevItem.entrada_com_nf || impDevItem.qtd_entrada || 0;
            const valorEntrada = impDevItem.valor_total_entrada_sped || 0;

            // Somar ao destino
            destinoItem.qtd_entrada_planilha = (destinoItem.qtd_entrada_planilha || 0) + qtdEntrada;
            destinoItem.qtd_entrada_total = (destinoItem.qtd_entrada_total || 0) + qtdEntrada;
            destinoItem.qtd_entrada = (destinoItem.qtd_entrada || 0) + qtdEntrada;
            destinoItem.entrada_com_nf = (destinoItem.entrada_com_nf || 0) + qtdEntrada;
            destinoItem.valor_total_entrada_sped = (destinoItem.valor_total_entrada_sped || 0) + valorEntrada;

            // Registrar transferência recebida
            if (!destinoItem.transferencias_recebidas) destinoItem.transferencias_recebidas = [];
            destinoItem.transferencias_recebidas.push({
                codigo_origem: impDevItem.codigo,
                categoria_origem: impDevItem.categoria_especial || '',
                qtd_entrada: qtdEntrada,
                valor_entrada: valorEntrada,
                data: new Date().toISOString()
            });

            // Recalcular destino
            recalcularProdutoAposTransferencia(destinoItem);

            // Salvar estado anterior e marcar como transferido
            impDevItem.status_anterior = impDevItem.status;
            impDevItem.transferido_manualmente = true;
            const tipoMap = { '07': 'Uso/Consumo', '08': 'Imobilizado', '09': 'Serviços', '99': 'Outras' };
            const destNome = tipoMap[destinoItem.tipo_item] || 'Mercadorias';
            impDevItem.transferencia_info = {
                origem: origem,
                destino: `${destNome} → ${destinoItem.codigo} - ${destinoItem.descricao}`,
                data: new Date().toISOString(),
                produto_destino: destinoItem.codigo,
                historico_id: data.historico ? data.historico.id : null
            };
            impDevItem.status = 'TRANSFERIDO';

            itensTransferidos[impDevItem.codigo] = {
                origem: origem,
                destino: `${destNome} → ${destinoItem.codigo}`,
                data: new Date().toLocaleString('pt-BR')
            };
        });

        fecharAutoTransferModal();
        clearSelection();
        applyCurrentFilter();
        updateStatistics();

        const historicoBtn = document.getElementById('historico-transferencias-btn');
        if (historicoBtn) historicoBtn.style.display = 'inline-flex';

        showMessage(`${selecionados.length} produto(s) transferido(s) automaticamente para seus destinos`, 'success');
    } catch (error) {
        console.error('Erro na transferência automática:', error);
        showMessage('Erro na transferência automática: ' + error.message, 'error');
    }
}

// Aplicar filtro atual
function applyCurrentFilter() {
    // Se há pesquisa ativa, re-executar a pesquisa com dados atualizados
    const searchTerm = (searchInput.value || '').toLowerCase().trim();
    if (searchTerm.length > 0) {
        filteredData = inventoryData.filter(item => {
            if (item.deleted || item.agrupado || item.status === 'TRANSFERIDO') return false;
            return item.codigo.toLowerCase().includes(searchTerm) ||
                   item.descricao.toLowerCase().includes(searchTerm);
        });
        renderTable();
        return;
    }

    const activeBtn = document.querySelector('.filter-btn.active');
    const filter = activeBtn ? activeBtn.dataset.filter : 'all';

    let baseInventory;

    // Primeiro nível: filtrar por categoria principal
    // Classificação por NOTA (não por produto):
    // - Entradas separadas com categoria_especial ficam EXCLUSIVAMENTE em Operações Especiais
    // - Entradas normais (sem categoria_especial) ficam em Mercadorias/Não Comerciais
    // - Sem duplicação: cada entrada no inventário aparece em apenas uma aba
    if (currentMainCategory === 'mercadorias') {
        // Mercadorias: excluir não-comerciais, divergências e entradas de importação/devolução
        const mercadoriasData = inventoryData.filter(item => {
            const tipo = item.tipo_item || '';
            const temDivergencia = item.divergencia_tipo_cfop === true;
            const catEsp = item.categoria_especial || '';
            return tipo !== '07' && tipo !== '08' && tipo !== '09' && tipo !== '99' && !temDivergencia && catEsp === '';
        });

        // Segundo nível: filtrar por classificação ST
        if (currentInventoryTab === 'nao-st') {
            baseInventory = mercadoriasData.filter(item => item.classificacao_st === 'NAO_ST');
        } else if (currentInventoryTab === 'st-puro') {
            baseInventory = mercadoriasData.filter(item => item.classificacao_st === 'ST_PURO');
        } else if (currentInventoryTab === 'st-misto') {
            baseInventory = mercadoriasData.filter(item => item.classificacao_st === 'ST_MISTO');
        } else {
            baseInventory = mercadoriasData.filter(item => item.classificacao_st === 'NAO_ST');
        }
    } else if (currentMainCategory === 'nao-comerciais') {
        // Não Comerciais: excluir entradas de importação/devolução
        const naoComerciais = inventoryData.filter(item => {
            const tipo = item.tipo_item || '';
            const temDivergencia = item.divergencia_tipo_cfop === true;
            const catEsp = item.categoria_especial || '';
            return (tipo === '07' || tipo === '08' || tipo === '09' || tipo === '99' || temDivergencia) && catEsp === '';
        });

        if (currentTipoItem === 'divergencia') {
            baseInventory = naoComerciais.filter(item => item.divergencia_tipo_cfop === true);
        } else {
            baseInventory = naoComerciais.filter(item => {
                const tipo = item.tipo_item || '';
                return tipo === currentTipoItem;
            });
        }
    } else if (currentMainCategory === 'operacoes-especiais') {
        // Operações Especiais: APENAS entradas separadas (classificadas por nota)
        const impDevData = inventoryData.filter(item => {
            const catEsp = item.categoria_especial || '';
            return catEsp !== '';
        });

        // Sub-aba: importacao, devolucao, outras, transferencia, uso_consumo ou remessa_retorno
        baseInventory = impDevData.filter(item => item.categoria_especial === currentSubImpDev);
    } else {
        // Fallback: mercadorias não-ST (sem importação/devolução)
        baseInventory = inventoryData.filter(item => {
            const tipo = item.tipo_item || '';
            const temDivergencia = item.divergencia_tipo_cfop === true;
            const catEsp = item.categoria_especial || '';
            return (tipo !== '07' && tipo !== '08' && tipo !== '09' && tipo !== '99' && !temDivergencia && catEsp === '') && item.classificacao_st === 'NAO_ST';
        });
    }

    // Depois, aplicar filtro de status dentro da aba
    if (filter === 'all') {
        filteredData = baseInventory.filter(item => !item.deleted && !item.agrupado &&
            !(item.transferido_manualmente && item.transferencia_info && item.transferencia_info.produto_destino));
    } else if (filter === 'DELETADOS') {
        filteredData = baseInventory.filter(item => item.deleted);
    } else if (filter === 'COM_CONVERSAO') {
        filteredData = baseInventory.filter(item => item.tem_conversao && !item.deleted && !item.agrupado);
    } else if (filter === 'COM_SIMILARIDADE') {
        filteredData = baseInventory.filter(item => produtosComSimilaridade.has(item.codigo) && !item.deleted && !item.agrupado);
    } else if (filter === 'AGRUPADOS') {
        filteredData = baseInventory.filter(item => (item.tem_agrupamento || item.agrupado) && !item.deleted);
    } else {
        // Filtros de status específicos (PRODUTOS_SEM_ALTERACAO, SAIDA_SEM_NF, ENTRADA_SEM_NF)
        filteredData = baseInventory.filter(item => item.status === filter && !item.deleted && !item.agrupado);
    }

    renderTable();
}

// Filtros
filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remover active de todos
        filterBtns.forEach(b => b.classList.remove('active'));
        // Adicionar active ao clicado
        btn.classList.add('active');

        // Controlar visibilidade da seção de similaridade e botão
        const filter = btn.dataset.filter;
        const similaritySection = document.querySelector('.similarity-section');
        const detectSimilarityBtn = document.getElementById('detect-similarity-btn');
        const tableContainer = document.querySelector('.table-container');

        if (filter === 'COM_SIMILARIDADE') {
            // Ocultar tabela principal (mostrar apenas grupos de similaridade)
            if (tableContainer) {
                tableContainer.style.display = 'none';
            }
            // Mostrar seção de similaridade se houver grupos detectados
            if (similarityGroups.length > 0) {
                similaritySection.style.display = 'block';
            } else {
                // Se não houver grupos, mostrar mensagem informativa centralizada
                similaritySection.style.display = 'block';
                const resultsDiv = document.getElementById('similarity-results');
                if (resultsDiv) {
                    resultsDiv.innerHTML = `
                        <div style="text-align: center; padding: 60px 20px; color: #666;">
                            <div style="font-size: 48px; margin-bottom: 20px;">🔍</div>
                            <h3 style="color: #333; margin-bottom: 10px;">Nenhum grupo de similaridade detectado</h3>
                            <p style="font-size: 16px;">Clique em "Detectar Produtos Similares" para analisar.</p>
                        </div>
                    `;
                }
            }
            // Mostrar botão de detectar similaridade
            if (detectSimilarityBtn) {
                detectSimilarityBtn.style.display = 'inline-block';
            }
        } else if (filter === 'AGRUPADOS') {
            // Mostrar tabela principal novamente
            if (tableContainer) {
                tableContainer.style.display = 'block';
            }
            // Ocultar seção de similaridade
            similaritySection.style.display = 'none';
            // Mostrar botão de detectar similaridade
            if (detectSimilarityBtn) {
                detectSimilarityBtn.style.display = 'inline-block';
            }
        } else {
            // Mostrar tabela principal novamente
            if (tableContainer) {
                tableContainer.style.display = 'block';
            }
            // Ocultar seção de similaridade para outros filtros
            similaritySection.style.display = 'none';
            // Ocultar botão de detectar similaridade
            if (detectSimilarityBtn) {
                detectSimilarityBtn.style.display = 'none';
            }
        }

        applyCurrentFilter();
    });
});

// Busca
searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase().trim();

    // Se há termo de busca, pesquisar em TODOS os inventários
    if (searchTerm.length > 0) {
        // Buscar em TODO o inventoryData (todas as categorias)
        filteredData = inventoryData.filter(item => {
            // Excluir deletados, agrupados e transferidos da busca global
            if (item.deleted || item.agrupado || item.status === 'TRANSFERIDO') return false;

            // Buscar por código ou descrição
            return item.codigo.toLowerCase().includes(searchTerm) ||
                   item.descricao.toLowerCase().includes(searchTerm);
        });

        renderTable();
        return;
    }

    // Se não há termo de busca, manter comportamento original (filtrar pela categoria/aba atual)
    const activeFilter = document.querySelector('.filter-btn.active').dataset.filter;

    // PRIMEIRO NÍVEL: Filtrar por categoria principal (Mercadorias vs Não Comerciais)
    let categoryFiltered;
    if (currentMainCategory === 'mercadorias') {
        // Mercadorias: excluir itens tipo 07, 08, 09, 99 e com divergência
        categoryFiltered = inventoryData.filter(item => {
            const tipo = item.tipo_item || '';
            const temDivergencia = item.divergencia_tipo_cfop === true;
            return tipo !== '07' && tipo !== '08' && tipo !== '09' && tipo !== '99' && !temDivergencia;
        });
    } else if (currentMainCategory === 'nao-comerciais') {
        // Não Comerciais: itens tipo 07, 08, 09, 99 OU com divergência
        categoryFiltered = inventoryData.filter(item => {
            const tipo = item.tipo_item || '';
            const temDivergencia = item.divergencia_tipo_cfop === true;
            return tipo === '07' || tipo === '08' || tipo === '09' || tipo === '99' || temDivergencia;
        });
    } else {
        categoryFiltered = inventoryData;
    }

    // SEGUNDO NÍVEL: Filtrar por aba de inventário (classificação ST ou tipo de não comercial)
    let baseInventory;
    if (currentMainCategory === 'mercadorias') {
        if (currentInventoryTab === 'nao-st') {
            baseInventory = categoryFiltered.filter(item => item.classificacao_st === 'NAO_ST');
        } else if (currentInventoryTab === 'st-puro') {
            baseInventory = categoryFiltered.filter(item => item.classificacao_st === 'ST_PURO');
        } else if (currentInventoryTab === 'st-misto') {
            baseInventory = categoryFiltered.filter(item => item.classificacao_st === 'ST_MISTO');
        } else {
            baseInventory = categoryFiltered.filter(item => item.classificacao_st === 'NAO_ST');
        }
    } else if (currentMainCategory === 'nao-comerciais') {
        if (currentTipoItem === 'divergencia') {
            baseInventory = categoryFiltered.filter(item => item.divergencia_tipo_cfop === true);
        } else {
            baseInventory = categoryFiltered.filter(item => {
                const tipo = item.tipo_item || '';
                return tipo === currentTipoItem;
            });
        }
    } else {
        baseInventory = categoryFiltered;
    }

    // TERCEIRO NÍVEL: Aplicar filtro de status dentro da aba
    let baseData;
    if (activeFilter === 'all') {
        baseData = baseInventory.filter(item => !item.deleted && !item.agrupado);
    } else if (activeFilter === 'DELETADOS') {
        baseData = baseInventory.filter(item => item.deleted);
    } else if (activeFilter === 'COM_CONVERSAO') {
        baseData = baseInventory.filter(item => item.tem_conversao && !item.deleted && !item.agrupado);
    } else if (activeFilter === 'COM_SIMILARIDADE') {
        baseData = baseInventory.filter(item => produtosComSimilaridade.has(item.codigo) && !item.deleted && !item.agrupado);
    } else if (activeFilter === 'AGRUPADOS') {
        baseData = baseInventory.filter(item => (item.tem_agrupamento || item.agrupado) && !item.deleted);
    } else {
        baseData = baseInventory.filter(item => item.status === activeFilter && !item.deleted && !item.agrupado);
    }

    filteredData = baseData;
    renderTable();
});

// Botão de Reset (apenas busca e filtros)
if (resetSearchBtn) {
    resetSearchBtn.addEventListener('click', () => {
        // Limpar campo de busca
        searchInput.value = '';

        // Resetar para filtro "Todos"
        filterBtns.forEach(btn => btn.classList.remove('active'));
        const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
        if (allBtn) {
            allBtn.classList.add('active');
        }

        // Resetar para aba "Não-ST"
        currentInventoryTab = 'nao-st';
        const tabButtons = document.querySelectorAll('.inventory-tab-btn');
        tabButtons.forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.inventory === 'nao-st') {
                btn.classList.add('active');
            }
        });

        // Aplicar filtro padrão
        applyCurrentFilter();

        // Feedback visual
        showMessage('Busca e filtros limpos', 'success');
    });
}

// Campos necessários para exportação — exclui arrays pesados de notas que causam erro 413
const EXPORT_FIELDS = [
    'codigo', 'descricao', 'unidade', 'classificacao_st', 'status', 'deleted',
    'estoque_inicial', 'estoque_final', 'entrada_com_nf', 'saida_com_nf',
    'mercadoria_disponivel', 'saida_apurada', 'saida_sem_nf', 'entrada_sem_nf',
    'preco_unitario', 'regra_preco', 'valor_saidas_sem_nf', 'valor_entradas_sem_nf',
    'aliquota_icms', 'valor_icms'
];

function prepararDadosExport(data) {
    return data.map(item => {
        const out = {};
        EXPORT_FIELDS.forEach(f => { if (f in item) out[f] = item[f]; });
        return out;
    });
}

// Retorna o título do relatório com base na aba e no filtro ativos
function getReportTitle(inventoryTab, activeFilter) {
    const titles = {
        'nao-st': {
            'SAIDA_SEM_NF':           'Relatório de Apuração de Saídas sem Nota Fiscal - Produtos a tributar',
            'ENTRADA_SEM_NF':         'Relatório de Apuração de Entradas sem Nota Fiscal - Produtos a tributar',
            'PRODUTOS_SEM_ALTERACAO': 'Relatório de Apuração de Produtos sem Alteração'
        },
        'st-puro': {
            'SAIDA_SEM_NF':           'Relatório de Apuração de Saídas sem Nota Fiscal - Produtos já tributados',
            'ENTRADA_SEM_NF':         'Relatório de Apuração de Entradas sem Nota Fiscal - Produtos já tributados',
            'PRODUTOS_SEM_ALTERACAO': 'Relatório de Apuração de Produtos sem Alteração já tributados'
        }
    };
    return titles[inventoryTab]?.[activeFilter] || 'Levantamento de Estoque e Cruzamento Fiscal';
}

// Exportar Excel
exportExcelBtn.addEventListener('click', async () => {
    showLoading(true);

    // Determinar nome do arquivo baseado na aba ativa
    let tabSuffix = '';
    let tabName = '';
    if (currentInventoryTab === 'st-puro') {
        tabSuffix = '_ST_Puro';
        tabName = 'ST Puro';
    } else if (currentInventoryTab === 'st-misto') {
        tabSuffix = '_ST_Misto';
        tabName = 'ST Misto';
    } else {
        tabSuffix = '_Nao_ST';
        tabName = 'Não-ST';
    }

    const activeFilter = document.querySelector('.filter-btn.active')?.dataset?.filter || 'all';
    const reportTitle = getReportTitle(currentInventoryTab, activeFilter);

    try {
        const response = await fetch('/export/excel', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                inventario: prepararDadosExport(filteredData),
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte,
                inventory_tab: currentInventoryTab,
                inventory_tab_name: tabName,
                report_title: reportTitle
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `inventario_${anoReferencia.value}${tabSuffix}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage(`Arquivo Excel exportado com sucesso! (${tabName})`, 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar Excel', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar Excel: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
});

// Exportar CSV
exportCsvBtn.addEventListener('click', async () => {
    showLoading(true);

    // Determinar nome do arquivo baseado na aba ativa
    let tabSuffix = '';
    let tabName = '';
    if (currentInventoryTab === 'st-puro') {
        tabSuffix = '_ST_Puro';
        tabName = 'ST Puro';
    } else if (currentInventoryTab === 'st-misto') {
        tabSuffix = '_ST_Misto';
        tabName = 'ST Misto';
    } else {
        tabSuffix = '_Nao_ST';
        tabName = 'Não-ST';
    }

    const activeFilter = document.querySelector('.filter-btn.active')?.dataset?.filter || 'all';
    const reportTitle = getReportTitle(currentInventoryTab, activeFilter);

    try {
        const response = await fetch('/export/csv', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                inventario: prepararDadosExport(filteredData),
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte,
                inventory_tab: currentInventoryTab,
                inventory_tab_name: tabName,
                report_title: reportTitle
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `inventario_${anoReferencia.value}${tabSuffix}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage(`Arquivo CSV exportado com sucesso! (${tabName})`, 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar CSV', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar CSV: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
});

// Exportar PDF
exportPdfBtn.addEventListener('click', async () => {
    showLoading(true);

    // Determinar nome do arquivo baseado na aba ativa
    let tabSuffix = '';
    let tabName = '';
    if (currentInventoryTab === 'st-puro') {
        tabSuffix = '_ST_Puro';
        tabName = 'ST Puro';
    } else if (currentInventoryTab === 'st-misto') {
        tabSuffix = '_ST_Misto';
        tabName = 'ST Misto';
    } else {
        tabSuffix = '_Nao_ST';
        tabName = 'Não-ST';
    }

    const activeFilter = document.querySelector('.filter-btn.active')?.dataset?.filter || 'all';
    const reportTitle = getReportTitle(currentInventoryTab, activeFilter);

    try {
        const response = await fetch('/export/pdf', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                inventario: prepararDadosExport(filteredData),
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte,
                inventory_tab: currentInventoryTab,
                inventory_tab_name: tabName,
                report_title: reportTitle
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `inventario_${anoReferencia.value}${tabSuffix}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage(`Arquivo PDF exportado com sucesso! (${tabName})`, 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar PDF', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar PDF: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
});

// ======== Detecção de Similaridade ========

// Event listeners para similaridade
if (detectSimilarityBtn) {
    detectSimilarityBtn.addEventListener('click', detectSimilarity);
}

if (similarityThreshold) {
    similarityThreshold.addEventListener('input', (e) => {
        thresholdValue.textContent = e.target.value;
    });
}

if (redetectBtn) {
    redetectBtn.addEventListener('click', detectSimilarity);
}

if (closeSimilarityBtn) {
    closeSimilarityBtn.addEventListener('click', () => {
        // Limpar grupos de similaridade detectados
        similarityGroups = [];
        produtosComSimilaridade.clear();

        // Limpar conteúdo HTML dos grupos
        const resultsDiv = document.getElementById('similarity-results');
        if (resultsDiv) {
            resultsDiv.innerHTML = '';
        }

        // Ocultar seção de similaridade
        document.querySelector('.similarity-section').style.display = 'none';

        // Mostrar tabela principal novamente
        const tableContainer = document.querySelector('.table-container');
        if (tableContainer) {
            tableContainer.style.display = 'block';
        }

        // Voltar para o filtro "Todos"
        filterBtns.forEach(b => b.classList.remove('active'));
        const allFilterBtn = document.querySelector('.filter-btn[data-filter="all"]');
        if (allFilterBtn) {
            allFilterBtn.classList.add('active');
        }
        applyCurrentFilter();

        scrollToResults();
    });
}

// Controlar indicador de progresso de similaridade
function showSimilarityProgress(message = 'Analisando produtos...') {
    const progressDiv = document.getElementById('similarity-progress');
    const progressText = document.getElementById('similarity-progress-text');
    const resultsDiv = document.getElementById('similarity-results');

    if (progressDiv && progressText) {
        progressText.textContent = message;
        progressDiv.style.display = 'flex';
        resultsDiv.style.display = 'none';
    }
}

function hideSimilarityProgress() {
    const progressDiv = document.getElementById('similarity-progress');
    const resultsDiv = document.getElementById('similarity-results');

    if (progressDiv) {
        progressDiv.style.display = 'none';
        resultsDiv.style.display = 'flex';
    }
}

// Detectar produtos similares
async function detectSimilarity() {
    const threshold = parseInt(similarityThreshold.value);

    // Mostrar seção de similaridade se ainda não estiver visível
    const similaritySection = document.querySelector('.similarity-section');
    if (similaritySection.style.display === 'none') {
        similaritySection.style.display = 'block';
        similaritySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Mostrar progresso específico de similaridade
    showSimilarityProgress(`Analisando ${inventoryData.length} produtos com sensibilidade de ${threshold}%...`);

    try {
        const response = await fetch('/detect-similar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                threshold: threshold
            })
        });

        if (response.ok) {
            const data = await response.json();
            similarityGroups = data.groups || [];

            // Atualizar set de produtos com similaridade
            produtosComSimilaridade.clear();
            data.produtos_com_similaridade.forEach(codigo => {
                produtosComSimilaridade.add(codigo);
            });

            // Renderizar grupos
            renderSimilarityGroups(similarityGroups);

            if (similarityGroups.length === 0) {
                showMessage(`Nenhum grupo de produtos similares encontrado com sensibilidade de ${threshold}%`, 'info');
            } else {
                // Ativar automaticamente o filtro "Com Similaridade"
                filterBtns.forEach(b => b.classList.remove('active'));
                const similarityFilterBtn = document.querySelector('.filter-btn[data-filter="COM_SIMILARIDADE"]');
                if (similarityFilterBtn) {
                    similarityFilterBtn.classList.add('active');
                }
                applyCurrentFilter();

                showMessage(`${data.total_groups} grupo(s) de similaridade detectados!`, 'success');
            }
        } else {
            const error = await response.json();
            showMessage(error.error || 'Erro ao detectar similaridade', 'error');
        }
    } catch (error) {
        showMessage('Erro ao detectar similaridade: ' + error.message, 'error');
    } finally {
        hideSimilarityProgress();
    }
}

// Renderizar grupos de similaridade
function renderSimilarityGroups(groups) {
    const resultsDiv = document.getElementById('similarity-results');

    if (groups.length === 0) {
        resultsDiv.innerHTML = '<p class="no-results">Nenhum grupo de similaridade detectado. Ajuste a sensibilidade e tente novamente.</p>';
        return;
    }

    resultsDiv.innerHTML = '';

    groups.forEach((group, index) => {
        const groupCard = document.createElement('div');
        groupCard.className = 'similarity-group-card';

        // Cabeçalho do grupo
        const header = document.createElement('div');
        header.className = 'group-header';
        header.innerHTML = `
            <h4>Grupo ${index + 1} - Similaridade: ${group.score}%</h4>
            <span class="product-count">${group.products.length} produtos</span>
        `;
        groupCard.appendChild(header);

        // Tabela de produtos do grupo
        const table = document.createElement('table');
        table.className = 'group-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th class="checkbox-col"><input type="checkbox" class="select-all-group" data-group="${index}" checked></th>
                    <th>Código</th>
                    <th>Descrição</th>
                    <th>UN</th>
                    <th>NCM</th>
                    <th>Estoque Inicial</th>
                    <th>Estoque Final</th>
                    <th>Entradas</th>
                    <th>Saídas</th>
                    <th>Saída S/ NF</th>
                    <th>Entrada S/ NF</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;

        const tbody = table.querySelector('tbody');

        // Calcular totais do grupo
        const groupTotals = {
            estoque_inicial: 0,
            estoque_final: 0,
            entrada_com_nf: 0,
            saida_com_nf: 0,
            saida_sem_nf: 0,
            entrada_sem_nf: 0
        };

        group.products.forEach(prod => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="checkbox-col"><input type="checkbox" class="group-product-checkbox" data-group="${index}" data-code="${prod.codigo}" checked></td>
                <td><strong>${prod.codigo}</strong></td>
                <td style="text-align: left;">${prod.descricao}</td>
                <td>${prod.unidade}</td>
                <td>${prod.ncm || '-'}</td>
                <td>${formatNumber(prod.estoque_inicial)}</td>
                <td>${formatNumber(prod.estoque_final)}</td>
                <td>${formatNumber(prod.entrada_com_nf)}</td>
                <td>${formatNumber(prod.saida_com_nf)}</td>
                <td>${formatNumber(prod.saida_sem_nf)}</td>
                <td>${formatNumber(prod.entrada_sem_nf || 0)}</td>
            `;
            tbody.appendChild(row);

            // Somar para totais
            groupTotals.estoque_inicial += prod.estoque_inicial || 0;
            groupTotals.estoque_final += prod.estoque_final || 0;
            groupTotals.entrada_com_nf += prod.entrada_com_nf || 0;
            groupTotals.saida_com_nf += prod.saida_com_nf || 0;
            groupTotals.saida_sem_nf += prod.saida_sem_nf || 0;
            groupTotals.entrada_sem_nf += (prod.entrada_sem_nf || 0);
        });

        // Adicionar linha de totalizador do grupo
        const totalizerRow = document.createElement('tr');
        totalizerRow.className = 'group-totalizer-row';
        totalizerRow.innerHTML = `
            <td></td>
            <td colspan="4"><strong>TOTAL DO GRUPO</strong></td>
            <td><strong>${formatNumber(groupTotals.estoque_inicial)}</strong></td>
            <td><strong>${formatNumber(groupTotals.estoque_final)}</strong></td>
            <td><strong>${formatNumber(groupTotals.entrada_com_nf)}</strong></td>
            <td><strong>${formatNumber(groupTotals.saida_com_nf)}</strong></td>
            <td><strong>${formatNumber(groupTotals.saida_sem_nf)}</strong></td>
            <td><strong>${formatNumber(groupTotals.entrada_sem_nf)}</strong></td>
        `;
        tbody.appendChild(totalizerRow);

        groupCard.appendChild(table);

        // Event listener para "Selecionar todos" do grupo
        const selectAllCheckbox = table.querySelector('.select-all-group');
        selectAllCheckbox.addEventListener('change', function() {
            const groupCheckboxes = table.querySelectorAll(`.group-product-checkbox[data-group="${index}"]`);
            groupCheckboxes.forEach(cb => cb.checked = this.checked);
            updateGroupSelector(index, select);
        });

        // Event listeners para checkboxes individuais
        const productCheckboxes = table.querySelectorAll('.group-product-checkbox');
        productCheckboxes.forEach(cb => {
            cb.addEventListener('change', function() {
                updateGroupSelector(index, select);
                // Atualizar "selecionar todos" se necessário
                const allChecked = Array.from(productCheckboxes).every(c => c.checked);
                selectAllCheckbox.checked = allChecked;
            });
        });

        // Botões de ação
        const actions = document.createElement('div');
        actions.className = 'group-actions';

        // Contador de selecionados
        const selectedCount = document.createElement('span');
        selectedCount.className = 'selected-count-label';
        selectedCount.id = `selected-count-group-${index}`;
        selectedCount.innerHTML = `<strong>${group.products.length} produtos selecionados</strong>`;
        actions.appendChild(selectedCount);

        // Selector de produto principal
        const selectLabel = document.createElement('label');
        selectLabel.innerHTML = '<strong>Produto Principal:</strong> ';
        const select = document.createElement('select');
        select.className = 'main-product-select';
        select.id = `main-select-group-${index}`;

        group.products.forEach(prod => {
            const option = document.createElement('option');
            option.value = prod.codigo;
            option.textContent = `${prod.codigo} - ${prod.descricao}`;
            select.appendChild(option);
        });

        selectLabel.appendChild(select);
        actions.appendChild(selectLabel);

        // Botão agrupar
        const mergeBtn = document.createElement('button');
        mergeBtn.className = 'btn btn-primary';
        mergeBtn.textContent = '📦 Agrupar Produtos Selecionados';
        mergeBtn.onclick = () => {
            const selectedCodes = Array.from(table.querySelectorAll('.group-product-checkbox:checked'))
                .map(cb => cb.dataset.code);
            mergeGroup(selectedCodes, select.value, index);
        };
        actions.appendChild(mergeBtn);

        groupCard.appendChild(actions);
        resultsDiv.appendChild(groupCard);
    });
}

// Atualizar selector de produto principal baseado em checkboxes
function updateGroupSelector(groupIndex, selectElement) {
    const checkboxes = document.querySelectorAll(`.group-product-checkbox[data-group="${groupIndex}"]:checked`);
    const selectedCodes = Array.from(checkboxes).map(cb => cb.dataset.code);
    const currentValue = selectElement.value;

    // Atualizar contador
    const countLabel = document.getElementById(`selected-count-group-${groupIndex}`);
    if (countLabel) {
        countLabel.innerHTML = `<strong>${selectedCodes.length} produtos selecionados</strong>`;
    }

    // Atualizar opções do select (apenas produtos selecionados)
    selectElement.innerHTML = '';
    selectedCodes.forEach(code => {
        const prod = inventoryData.find(p => p.codigo === code);
        if (prod) {
            const option = document.createElement('option');
            option.value = code;
            option.textContent = `${code} - ${prod.descricao}`;
            selectElement.appendChild(option);
        }
    });

    // Restaurar valor anterior se ainda estiver selecionado
    if (selectedCodes.includes(currentValue)) {
        selectElement.value = currentValue;
    }
}

// Agrupar produtos
async function mergeGroup(productCodes, mainCode, groupIndex) {
    // Validar seleção mínima
    if (productCodes.length < 2) {
        showMessage('Selecione pelo menos 2 produtos para agrupar', 'error');
        return;
    }

    // Validar que o produto principal está na lista
    if (!productCodes.includes(mainCode)) {
        showMessage('O produto principal deve estar selecionado', 'error');
        return;
    }

    if (!confirm(`Deseja agrupar ${productCodes.length} produtos em ${mainCode}?\n\nOs produtos secundários serão marcados como agrupados e suas movimentações serão consolidadas no produto principal.`)) {
        return;
    }

    showLoading(true);

    try {
        const response = await fetch('/merge-products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                product_codes: productCodes,
                main_code: mainCode
            })
        });

        if (response.ok) {
            const data = await response.json();

            // Atualizar inventário global
            inventoryData = data.inventario;

            // Recalcular status do produto principal após agrupamento
            const mainProd = inventoryData.find(p => p.codigo === mainCode);
            if (mainProd) {
                recalcularProdutoAposTransferencia(mainProd);
            }

            // Re-detectar similaridade
            await detectSimilarity();

            // Atualizar tabela principal
            applyCurrentFilter();
            updateStatistics();

            showMessage('Produtos agrupados com sucesso!', 'success');
        } else {
            const error = await response.json();
            showMessage(error.error || 'Erro ao agrupar produtos', 'error');
        }
    } catch (error) {
        showMessage('Erro ao agrupar produtos: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Desagrupar todos os produtos de um produto principal
async function ungroupProducts(mainCode) {
    if (!confirm(`Deseja desagrupar todos os produtos de ${mainCode}?\n\nTodos os produtos agrupados voltarão a aparecer individualmente nas listagens.`)) {
        return;
    }

    showLoading(true);

    try {
        const response = await fetch('/ungroup-products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                main_code: mainCode
            })
        });

        if (response.ok) {
            const data = await response.json();

            // Atualizar inventário global
            inventoryData = data.inventario;

            // Re-detectar similaridade se a seção estiver aberta
            const similaritySection = document.querySelector('.similarity-section');
            if (similaritySection.style.display !== 'none') {
                await detectSimilarity();
            }

            // Atualizar tabela principal
            applyCurrentFilter();
            updateStatistics();

            showMessage('Produtos desagrupados com sucesso!', 'success');
        } else {
            const error = await response.json();
            showMessage(error.error || 'Erro ao desagrupar produtos', 'error');
        }
    } catch (error) {
        showMessage('Erro ao desagrupar produtos: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Remover um produto específico de um grupo
async function removeFromGroup(productCode, mainCode) {
    if (!confirm(`Deseja remover o produto ${productCode} do grupo ${mainCode}?\n\nO produto voltará a aparecer individualmente nas listagens.`)) {
        return;
    }

    showLoading(true);

    try {
        const response = await fetch('/remove-from-group', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                product_code: productCode,
                main_code: mainCode
            })
        });

        if (response.ok) {
            const data = await response.json();

            // Atualizar inventário global
            inventoryData = data.inventario;

            // Re-detectar similaridade se a seção estiver aberta
            const similaritySection = document.querySelector('.similarity-section');
            if (similaritySection.style.display !== 'none') {
                await detectSimilarity();
            }

            // Atualizar tabela principal
            applyCurrentFilter();
            updateStatistics();

            showMessage(`Produto ${productCode} removido do grupo com sucesso!`, 'success');
        } else {
            const error = await response.json();
            showMessage(error.error || 'Erro ao remover produto do grupo', 'error');
        }
    } catch (error) {
        showMessage('Erro ao remover produto do grupo: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Funções auxiliares
// Variável global para controlar o progresso
let progressInterval = null;

function showLoading(show, withProgress = false) {
    const loading = document.querySelector('.loading');
    const progressBar = document.getElementById('progress-bar');
    const progressPercentage = document.getElementById('progress-percentage');
    const progressContainer = document.querySelector('.progress-container');

    if (show) {
        loading.style.display = 'block';

        if (withProgress) {
            // Mostrar barra de progresso
            if (progressContainer) progressContainer.style.display = 'block';
            if (progressPercentage) progressPercentage.style.display = 'block';

            // Resetar progresso
            updateProgress(0);

            // Iniciar simulação de progresso
            startProgressSimulation();
        } else {
            // Ocultar barra de progresso
            if (progressContainer) progressContainer.style.display = 'none';
            if (progressPercentage) progressPercentage.style.display = 'none';
        }
    } else {
        loading.style.display = 'none';

        // Parar simulação de progresso
        stopProgressSimulation();

        // Resetar progresso
        updateProgress(0);
    }
}

function updateProgress(percentage) {
    const progressBar = document.getElementById('progress-bar');
    const progressPercentage = document.getElementById('progress-percentage');

    if (progressBar) {
        progressBar.style.width = percentage + '%';
    }

    if (progressPercentage) {
        progressPercentage.textContent = Math.round(percentage) + '%';
    }
}

function startProgressSimulation() {
    let progress = 0;
    const maxProgress = 90; // Máximo 90%, completamos em 100% quando terminar

    // Limpar intervalo anterior se existir
    if (progressInterval) {
        clearInterval(progressInterval);
    }

    // Simular progresso gradual
    progressInterval = setInterval(() => {
        if (progress < maxProgress) {
            // Progresso mais rápido no início, mais lento próximo ao fim
            const increment = progress < 30 ? 2 : (progress < 60 ? 1 : 0.5);
            progress += increment;

            if (progress > maxProgress) {
                progress = maxProgress;
            }

            updateProgress(progress);
        }
    }, 200); // Atualiza a cada 200ms
}

function stopProgressSimulation() {
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

function completeProgress() {
    stopProgressSimulation();
    updateProgress(100);
}

function showMessage(text, type) {
    const messageEl = document.querySelector('.message');
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.style.display = 'block';

    setTimeout(() => {
        messageEl.style.display = 'none';
    }, 5000);
}

function showUploadMessage(text, type) {
    const messageEl = document.getElementById('upload-message');
    messageEl.textContent = text;
    messageEl.className = `upload-message ${type}`;
    messageEl.style.display = 'block';

    // Não ocultar automaticamente - deixar visível até próxima ação
}

function formatNumber(value) {
    return parseFloat(value).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatCurrency(value) {
    return parseFloat(value).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

// Formatar data de DDMMYYYY ou YYYYMMDD para DD/MM/YYYY
function formatDate(dateStr) {
    if (!dateStr || dateStr === '-' || dateStr === '') return '-';

    const cleanDate = String(dateStr).replace(/\D/g, '');

    if (cleanDate.length >= 8) {
        // Tentar YYYYMMDD primeiro
        let y = parseInt(cleanDate.substring(0, 4));
        let m = parseInt(cleanDate.substring(4, 6));
        let d = parseInt(cleanDate.substring(6, 8));
        if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
            return `${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y}`;
        }

        // Tentar DDMMYYYY
        d = parseInt(cleanDate.substring(0, 2));
        m = parseInt(cleanDate.substring(2, 4));
        y = parseInt(cleanDate.substring(4, 8));
        if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= 2100) {
            return `${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y}`;
        }
    }

    // Se já tem barras e é válido, retornar como está
    if (dateStr.includes('/')) {
        const parts = dateStr.split('/');
        if (parts.length === 3) {
            const d = parseInt(parts[0]), m = parseInt(parts[1]), y = parseInt(parts[2]);
            if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1900 && y <= 2100) {
                return dateStr;
            }
        }
    }

    return dateStr;
}

// Função auxiliar para criar FileList (workaround para navegadores)
function createFileList(files) {
    const dataTransfer = new DataTransfer();
    files.forEach(file => dataTransfer.items.add(file));
    return dataTransfer.files;
}

// Botão Nova Análise - Resetar completamente a aplicação
if (newAnalysisBtn) {
    newAnalysisBtn.addEventListener('click', async () => {
        if (confirm('Deseja iniciar uma nova análise? Todos os dados atuais serão perdidos.')) {
            showLoading(true);

            try {
                // Chamar endpoint de limpeza no backend
                await fetch('/clear', {
                    method: 'POST'
                });

                // Resetar TODAS as variáveis globais
                uploadedFiles = {};
                inventoryData = [];
                filteredData = [];
                deletedItems = [];
                movimentacaoData = [];
                entradaPlanilhaData = [];
                saidaPlanilhaData = [];
                saidaPlanilhaCount = 0;
                selectedItems.clear();
                dadosContribuinte = {};
                currentModalData = null;
                similarityGroups = [];
                produtosComSimilaridade.clear();
                analiseNotasNaoEscrituradas = null;
                chavesNaoEscrituradas = [];
                analiseDivergenciasTributarias = null;
                divergenciasFiltradas = [];
                produtoDivergenciaAtual = null;
                window.dadosRecalculo = null;
                window.analiseOperacoesInternas = null;
                window.movimentacoesNaoComerciais = [];

                // Resetar estado de navegação
                currentMainCategory = 'mercadorias';
                currentInventoryTab = 'nao-st';
                currentTipoItem = '07';
                currentSubImpDev = 'importacao';

                // Limpar inputs de arquivo
                spedAtualFiles.value = '';
                spedAnteriorFiles.value = '';
                entradaFile.value = '';
                saidaFile.value = '';

                // Resetar ano de referência
                anoReferencia.value = '2024';

                // Limpar listas de arquivos
                document.getElementById('sped-atual-list').innerHTML = 'Nenhum arquivo selecionado';
                document.getElementById('sped-anterior-list').innerHTML = 'Nenhum arquivo selecionado';
                document.getElementById('entrada-name').textContent = 'Nenhum arquivo selecionado';
                document.getElementById('saida-name').textContent = 'Nenhum arquivo selecionado';

                // Limpar mensagem de upload
                document.getElementById('upload-message').style.display = 'none';

                // Limpar campo de busca
                searchInput.value = '';

                // Resetar filtros
                filterBtns.forEach(btn => btn.classList.remove('active'));
                const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
                if (allBtn) {
                    allBtn.classList.add('active');
                }

                // Ocultar seções
                document.querySelector('.process-section').style.display = 'none';
                document.querySelector('.results-section').style.display = 'none';
                document.getElementById('bulk-actions').style.display = 'none';

                // Limpar tabelas
                document.getElementById('inventory-tbody').innerHTML = '';

                // Ocultar botão Nova Análise
                newAnalysisBtn.style.display = 'none';
                setNavStep(1);

                // Scroll para o topo
                window.scrollTo({ top: 0, behavior: 'smooth' });

                showMessage('Sistema resetado. Você pode começar uma nova análise.', 'success');
            } catch (error) {
                showMessage('Erro ao resetar sistema: ' + error.message, 'error');
            } finally {
                showLoading(false);
            }
        }
    });
}

// ======== Botão Flutuante - Voltar aos Resultados ========

// Inicializar botão flutuante quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', function() {
    const scrollBtn = document.getElementById('scroll-to-results-btn');
    const resultsSection = document.querySelector('.results-section');

    if (!scrollBtn || !resultsSection) {
        console.warn('Botão flutuante ou seção de resultados não encontrados');
        return;
    }

    // Verificar se deve mostrar o botão
    function checkScrollPosition() {
        // Verificar se a seção de resultados está visível
        const resultsSectionVisible = resultsSection.style.display !== 'none' &&
                                       resultsSection.offsetParent !== null;

        if (!resultsSectionVisible) {
            scrollBtn.classList.remove('visible');
            return;
        }

        // Calcular posição atual da seção de resultados
        const resultsRect = resultsSection.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

        // Mostrar o botão quando o topo da seção de resultados não está mais visível
        // (quando rolou mais de 150px abaixo do início da seção)
        if (resultsRect.top < -150) {
            scrollBtn.classList.add('visible');
        } else {
            scrollBtn.classList.remove('visible');
        }
    }

    // Scroll suave para a seção de resultados
    function scrollToResults() {
        const resultsRect = resultsSection.getBoundingClientRect();
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const targetPosition = scrollTop + resultsRect.top - 20;

        window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
        });
    }

    // Event listener para scroll (com throttle para performance)
    let ticking = false;
    window.addEventListener('scroll', function() {
        if (!ticking) {
            window.requestAnimationFrame(function() {
                checkScrollPosition();
                ticking = false;
            });
            ticking = true;
        }
    });

    // Event listener para clique no botão
    scrollBtn.addEventListener('click', scrollToResults);

    // Observer para detectar quando a seção de resultados fica visível/invisível
    const observer = new MutationObserver(function(mutations) {
        setTimeout(checkScrollPosition, 100);
    });

    observer.observe(resultsSection, { attributes: true, attributeFilter: ['style'] });

    // Verificação inicial
    checkScrollPosition();
});

// ======== Funções do Modal de Notas de Saída ========

// Abrir modal de movimentação do produto (entrada + saída)
async function openSalesModal(codigo, descricao, unidade, categoriaItem = '') {
    console.log('=== ABRINDO MODAL DE MOVIMENTAÇÃO ===');
    console.log('Código:', codigo);
    console.log('Categoria do item:', categoriaItem);
    console.log('Total entrada disponível:', entradaPlanilhaData.length);
    console.log('Total saída disponível:', saidaPlanilhaData.length);

    // Determinar categoria e subtipo baseado no item clicado
    // Se o item tem categoria_especial (importacao, devolucao, outras, transferencia, uso_consumo, remessa_retorno), usar 'operacoes-especiais'
    // Caso contrário, usar a categoria da aba atual
    const categoria = categoriaItem ? 'operacoes-especiais' : currentMainCategory;
    const subImpDev = categoriaItem || currentSubImpDev || '';

    // Atualizar informações do modal
    document.getElementById('modal-product-code').textContent = codigo;
    document.getElementById('modal-product-desc').textContent = descricao;

    // Mostrar loading
    const modal = document.getElementById('sales-modal');
    const tbodyEntrada = document.getElementById('modal-entrada-tbody');
    const tbodySaida = document.getElementById('modal-sales-tbody');
    tbodyEntrada.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px;">Carregando...</td></tr>';
    tbodySaida.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px;">Carregando...</td></tr>';

    // Exibir modal
    modal.style.display = 'flex';

    try {
        // Fazer requisição ao backend
        const response = await fetch(`/product-sales/${codigo}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                categoria: categoria,  // Para filtrar notas conforme a aba ativa ou categoria do item
                sub_impdev: subImpDev,  // Subtipo: 'importacao', 'devolucao' ou 'outras'
                transferencias_recebidas: (() => {
                    // Não enviar transferências recebidas quando abrindo da aba Operações Especiais
                    // (essas notas já são exibidas diretamente, evitando duplicação)
                    if (categoria === 'operacoes-especiais') return [];
                    // Buscar transferências recebidas do produto no inventoryData
                    const prod = inventoryData.find(i => i.codigo === codigo && !(i.categoria_especial));
                    return (prod && prod.transferencias_recebidas) || [];
                })(),
                codigos_agrupados: (() => {
                    // Se o produto tem agrupamento, enviar códigos dos produtos agrupados
                    const prod = inventoryData.find(i => i.codigo === codigo && !(i.categoria_especial));
                    if (prod && prod.tem_agrupamento) {
                        // Buscar códigos agrupados neste produto
                        return inventoryData
                            .filter(p => p.agrupado && p.agrupado_em === codigo)
                            .map(p => p.codigo);
                    }
                    return [];
                })()
            })
        });

        const data = await response.json();

        console.log('=== DEBUG FRONTEND ===');
        console.log('Código:', codigo);
        console.log('Notas de entrada:', data.total_entrada);
        console.log('Notas de saída:', data.total_saida);
        console.log('Total de notas:', data.total_notas);
        console.log('======================');

        if (response.ok) {
            // Atualizar totais
            document.getElementById('modal-total-entrada').textContent = data.total_entrada;
            document.getElementById('modal-total-saida').textContent = data.total_saida;
            document.getElementById('modal-total-notas').textContent = data.total_notas;

            // Armazenar dados do modal para exportação
            currentModalData = {
                codigo: codigo,
                descricao: descricao,
                unidade: unidade,
                total_entrada: data.total_entrada,
                total_saida: data.total_saida,
                total_notas: data.total_notas,
                notas_entrada: data.notas_entrada,
                notas_saida: data.notas_saida
            };

            // Renderizar tabelas (entrada primeiro, depois saída)
            renderNotasModalTable('modal-entrada-tbody', data.notas_entrada, unidade, 'entrada', codigo);
            renderNotasModalTable('modal-sales-tbody', data.notas_saida, unidade, 'saida', codigo);

            // Mostrar mensagem se não houver notas
            if (data.total_notas === 0) {
                console.warn('Nenhuma nota encontrada para o produto', codigo);
                showMessage('Nenhuma nota de entrada ou saída encontrada para este produto', 'warning');
            }
        } else {
            console.error('Erro na resposta:', data.error);
            showMessage(data.error || 'Erro ao buscar movimentação', 'error');
            tbodyEntrada.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px; color: #dc3545;">Erro ao carregar dados</td></tr>';
            tbodySaida.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px; color: #dc3545;">Erro ao carregar dados</td></tr>';
        }
    } catch (error) {
        console.error('Erro ao buscar notas:', error);
        showMessage('Erro ao buscar movimentação: ' + error.message, 'error');
        tbodyEntrada.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px; color: #dc3545;">Erro ao carregar dados</td></tr>';
        tbodySaida.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 30px; color: #dc3545;">Erro ao carregar dados</td></tr>';
    }
}

// Renderizar tabela de notas no modal (entrada ou saída)
function renderNotasModalTable(tbodyId, notas, unidade, tipo, codigoProduto = '') {
    const tbody = document.getElementById(tbodyId);
    tbody.innerHTML = '';

    const tipoLabel = tipo === 'entrada' ? 'entrada' : 'saída';

    if (!notas || notas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 30px; color: #6c757d;">Nenhuma nota de ${tipoLabel} encontrada para este produto</td></tr>`;
        return;
    }

    // Ordenar notas por data (mais antiga para mais recente)
    const notasOrdenadas = [...notas].sort((a, b) => {
        const parseData = (dataStr) => {
            if (!dataStr || dataStr === '-') return new Date(0);
            const partes = dataStr.split('/');
            if (partes.length === 3) {
                return new Date(`${partes[2]}-${partes[1]}-${partes[0]}`);
            }
            return new Date(dataStr);
        };
        return parseData(a.data) - parseData(b.data);
    });

    // Calcular totais
    let totalQuantidade = 0;
    let totalValor = 0;

    notasOrdenadas.forEach(nota => {
        const row = document.createElement('tr');

        // Chave da nota
        const chaveCompleta = nota.chave_nfe || '-';

        // Verificar se esta nota tem evento fiscal (lookup direto no mapa)
        const eventoFiscal = chavesComEventos[chaveCompleta] || null;

        let chaveDisplay = chaveCompleta;
        if (eventoFiscal) {
            row.classList.add('nota-com-evento');
            chaveDisplay = `<span class="chave-evento" title="${eventoFiscal}">⚠️ ${chaveCompleta}</span>`;
        }

        // Calcular valor unitário (valor total / quantidade)
        const quantidade = nota.quantidade || 0;
        const valorTotal = nota.valor || 0;
        const valorUnitario = quantidade > 0 ? valorTotal / quantidade : 0;

        const cstDisplay = nota.cst_icms || '-';

        row.innerHTML = `
            <td>${formatDate(nota.data)}</td>
            <td>${nota.numero_nota || '-'}</td>
            <td>${chaveDisplay}</td>
            <td>${cstDisplay}</td>
            <td>${unidade || 'UN'}</td>
            <td>${formatNumber(quantidade)}</td>
            <td>${formatCurrency(valorUnitario)}</td>
            <td>${formatCurrency(valorTotal)}</td>
        `;

        tbody.appendChild(row);

        // Somar para totais
        totalQuantidade += quantidade;
        totalValor += valorTotal;
    });

    // Adicionar linha de totalizador
    const totalizerRow = document.createElement('tr');
    totalizerRow.className = 'modal-totalizer-row';
    totalizerRow.innerHTML = `
        <td colspan="5" style="text-align: right;"><strong>TOTAL:</strong></td>
        <td><strong>${formatNumber(totalQuantidade)}</strong></td>
        <td></td>
        <td><strong>${formatCurrency(totalValor)}</strong></td>
    `;
    tbody.appendChild(totalizerRow);
}

// Fechar modal
function closeSalesModal() {
    const modal = document.getElementById('sales-modal');
    modal.style.display = 'none';
}

// Fechar modal ao clicar fora dele
document.addEventListener('DOMContentLoaded', function() {
    const modal = document.getElementById('sales-modal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeSalesModal();
            }
        });
    }

    // Fechar modal com tecla ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const modal = document.getElementById('sales-modal');
            if (modal && modal.style.display === 'flex') {
                closeSalesModal();
            }
        }
    });
});

// ======== Funções de Exportação do Modal ========

// Exportar modal para Excel (entrada + saída)
async function exportModalExcel() {
    if (!currentModalData) {
        showMessage('Nenhum dado disponível para exportar', 'error');
        return;
    }

    // Calcular totais de entrada
    let totalQtdEntrada = 0;
    let totalValorEntrada = 0;
    if (currentModalData.notas_entrada) {
        currentModalData.notas_entrada.forEach(nota => {
            totalQtdEntrada += nota.quantidade || 0;
            totalValorEntrada += nota.valor || 0;
        });
    }

    // Calcular totais de saída
    let totalQtdSaida = 0;
    let totalValorSaida = 0;
    if (currentModalData.notas_saida) {
        currentModalData.notas_saida.forEach(nota => {
            totalQtdSaida += nota.quantidade || 0;
            totalValorSaida += nota.valor || 0;
        });
    }

    showLoading(true);

    try {
        const response = await fetch('/export/modal-excel', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                codigo: currentModalData.codigo,
                descricao: currentModalData.descricao,
                total_entrada: currentModalData.total_entrada,
                total_saida: currentModalData.total_saida,
                total_notas: currentModalData.total_notas,
                notas_entrada: currentModalData.notas_entrada || [],
                notas_saida: currentModalData.notas_saida || [],
                total_qtd_entrada: totalQtdEntrada,
                total_valor_entrada: totalValorEntrada,
                total_qtd_saida: totalQtdSaida,
                total_valor_saida: totalValorSaida,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `movimentacao_${currentModalData.codigo}_${anoReferencia.value}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage('Arquivo Excel exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar Excel', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar Excel: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Exportar modal para PDF (entrada + saída)
async function exportModalPdf() {
    if (!currentModalData) {
        showMessage('Nenhum dado disponível para exportar', 'error');
        return;
    }

    // Calcular totais de entrada
    let totalQtdEntrada = 0;
    let totalValorEntrada = 0;
    if (currentModalData.notas_entrada) {
        currentModalData.notas_entrada.forEach(nota => {
            totalQtdEntrada += nota.quantidade || 0;
            totalValorEntrada += nota.valor || 0;
        });
    }

    // Calcular totais de saída
    let totalQtdSaida = 0;
    let totalValorSaida = 0;
    if (currentModalData.notas_saida) {
        currentModalData.notas_saida.forEach(nota => {
            totalQtdSaida += nota.quantidade || 0;
            totalValorSaida += nota.valor || 0;
        });
    }

    showLoading(true);

    try {
        const response = await fetch('/export/modal-pdf', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                codigo: currentModalData.codigo,
                descricao: currentModalData.descricao,
                total_entrada: currentModalData.total_entrada,
                total_saida: currentModalData.total_saida,
                total_notas: currentModalData.total_notas,
                notas_entrada: currentModalData.notas_entrada || [],
                notas_saida: currentModalData.notas_saida || [],
                total_qtd_entrada: totalQtdEntrada,
                total_valor_entrada: totalValorEntrada,
                total_qtd_saida: totalQtdSaida,
                total_valor_saida: totalValorSaida,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `movimentacao_${currentModalData.codigo}_${anoReferencia.value}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage('Arquivo PDF exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar PDF', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar PDF: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}


// ==================== EXPORTAÇÃO EM LOTE DE NOTAS ====================

async function exportBatchNotes(formato) {
    if (selectedItems.size === 0) {
        showMessage('Selecione ao menos um produto para exportar as notas.', 'error');
        return;
    }

    const anoReferencia = document.getElementById('ano-referencia');

    // Montar lista de produtos selecionados com seus dados de contexto
    const produtos = [];
    for (const idx of selectedItems) {
        const item = inventoryData[idx];
        if (!item || item.deleted) continue;

        const codigos_agrupados = item.tem_agrupamento
            ? inventoryData.filter(p => p.agrupado && p.agrupado_em === item.codigo).map(p => p.codigo)
            : [];

        const transferencias_recebidas = (!item.categoria_especial && item.transferencias_recebidas)
            ? item.transferencias_recebidas
            : [];

        produtos.push({
            codigo: item.codigo,
            descricao: item.descricao || '',
            categoria: item.categoria_especial ? 'operacoes-especiais' : currentMainCategory,
            sub_impdev: item.categoria_especial || '',
            codigos_agrupados,
            transferencias_recebidas
        });
    }

    if (produtos.length === 0) {
        showMessage('Nenhum produto válido selecionado.', 'error');
        return;
    }

    showLoading(true);
    try {
        const endpoint = formato === 'pdf' ? '/export/batch-notes-pdf' : '/export/batch-notes-excel';
        const ext = formato === 'pdf' ? 'pdf' : 'xlsx';
        const nomes = produtos.length === 1 ? produtos[0].codigo : `${produtos.length}_produtos`;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                produtos,
                ano_referencia: anoReferencia ? anoReferencia.value : '2024',
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `notas_lote_${nomes}.${ext}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showMessage(`Relatório de notas (${formato.toUpperCase()}) exportado com sucesso!`, 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || `Erro ao exportar ${formato.toUpperCase()}`, 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar notas em lote: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ==================== NOTAS NÃO ESCRITURADAS ====================

// Event listener para botão de notas não escrituradas
if (notasNaoEscrituradasBtn) {
    notasNaoEscrituradasBtn.addEventListener('click', () => {
        if (analiseNotasNaoEscrituradas) {
            openNotasNaoEscrituradasModal();
        }
    });
}

// Abrir modal de notas não escrituradas
function openNotasNaoEscrituradasModal() {
    const modal = document.getElementById('notas-nao-escrituradas-modal');
    if (!modal || !analiseNotasNaoEscrituradas) return;

    // Preencher estatísticas gerais
    const stats = analiseNotasNaoEscrituradas.estatisticas || {};
    document.getElementById('stat-total-analisadas').textContent = stats.total_chaves_analisadas || 0;
    document.getElementById('stat-notas-problematicas').textContent = stats.total_chaves_problematicas || 0;
    document.getElementById('stat-produtos-removidos').textContent = stats.total_produtos_para_remover || 0;

    // Consolidar dados de entrada e saída
    const entrada = analiseNotasNaoEscrituradas.entrada || {};
    const saida = analiseNotasNaoEscrituradas.saida || {};
    const produtosRemovidos = analiseNotasNaoEscrituradas.produtos_removidos_detalhados || [];

    // Filtrar apenas eventos críticos (Desconhecimento e Operação não Realizada)
    const eventosCriticos = ['desconhecimento da operacao', 'desconhecimento da operação',
                             'operacao nao realizada', 'operação não realizada',
                             'operacao não realizada', 'operação nao realizada'];

    const notasInvalidasEntrada = [...(entrada.no_sped || []), ...(entrada.na_planilha || [])]
        .filter(nota => eventosCriticos.includes((nota.desc_evento || '').toLowerCase().trim()));

    const notasInvalidasSaida = [...(saida.no_sped || []), ...(saida.na_planilha || [])]
        .filter(nota => eventosCriticos.includes((nota.desc_evento || '').toLowerCase().trim()));

    // Calcular total de notas inválidas
    const totalNotasInvalidas = notasInvalidasEntrada.length + notasInvalidasSaida.length;
    document.getElementById('stat-notas-invalidas').textContent = totalNotasInvalidas;

    // Preencher estatísticas TIPO 2 (Ausentes do SPED)
    const ausentesSped = analiseNotasNaoEscrituradas.ausentes_sped || {};
    const totalNotasEntrada = ausentesSped.total_notas_entrada || 0;
    const totalNotasSaida = ausentesSped.total_notas_saida || 0;
    const invalidasEntrada = ausentesSped.invalidas_entrada || 0;
    const invalidasSaida = ausentesSped.invalidas_saida || 0;

    // Exibir total de notas com badge de inválidas se houver
    const htmlEntrada = invalidasEntrada > 0
        ? `${totalNotasEntrada} <span class="item-count-secondary">(${invalidasEntrada} inválidas)</span>`
        : totalNotasEntrada.toString();
    const htmlSaida = invalidasSaida > 0
        ? `${totalNotasSaida} <span class="item-count-secondary">(${invalidasSaida} inválidas)</span>`
        : totalNotasSaida.toString();

    document.getElementById('stat-ausentes-entrada').innerHTML = htmlEntrada;
    document.getElementById('stat-ausentes-saida').innerHTML = htmlSaida;

    // Preencher aba de produtos removidos
    fillProdutosRemovidosTable('tbody-produtos-removidos', produtosRemovidos);

    // Preencher aba de notas inválidas (consolidada)
    fillNotasInvalidasTable('tbody-notas-invalidas', notasInvalidasEntrada, notasInvalidasSaida);

    // Preencher abas de ausentes do SPED
    fillAusentesTable('tbody-ausentes-entrada', ausentesSped.ausentes_entrada || []);
    fillAusentesTable('tbody-ausentes-saida', ausentesSped.ausentes_saida || []);

    // Mostrar modal
    modal.style.display = 'flex';
}

// Preencher tabela de produtos removidos
function fillProdutosRemovidosTable(tbodyId, produtos) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    if (produtos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center;">Nenhum produto removido</td></tr>';
        return;
    }

    let html = '';
    for (const produto of produtos) {
        // Definir cor por tipo
        const tipoColor = produto.tipo === 'ENTRADA' ? '#10b981' : '#ef4444';
        const fonteColor = produto.fonte === 'SPED' ? '#3b82f6' : '#8b5cf6';

        html += `
            <tr>
                <td><strong>${produto.codigo || ''}</strong></td>
                <td>${produto.descricao || ''}</td>
                <td><span style="background: ${tipoColor}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">${produto.tipo || ''}</span></td>
                <td><span style="background: ${fonteColor}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">${produto.fonte || ''}</span></td>
                <td style="font-size: 0.85em;">${produto.chave_nfe || ''}</td>
                <td>${produto.numero_nota || '-'}</td>
                <td>${produto.data || '-'}</td>
                <td>${produto.cfop || '-'}</td>
                <td>${formatNumber(produto.quantidade || 0)}</td>
                <td>R$ ${formatNumber(produto.valor_total || 0)}</td>
            </tr>
        `;
    }
    tbody.innerHTML = html;
}

// Preencher tabela de notas inválidas (consolidada: entrada + saída)
function fillNotasInvalidasTable(tbodyId, notasEntrada, notasSaida) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    const totalNotas = notasEntrada.length + notasSaida.length;

    if (totalNotas === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center;">Nenhuma nota inválida encontrada</td></tr>';
        return;
    }

    let html = '';

    // Adicionar notas de ENTRADA
    for (const nota of notasEntrada) {
        html += `
            <tr>
                <td><span style="background: #10b981; color: white; padding: 3px 8px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">ENTRADA</span></td>
                <td style="font-size: 0.85em;">${nota.chave_nfe || ''}</td>
                <td>${nota.desc_evento || ''}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td>${nota.data || '-'}</td>
                <td>${nota.cfop || '-'}</td>
                <td>${nota.total_itens || 0}</td>
                <td>R$ ${formatNumber(nota.valor_total || 0)}</td>
            </tr>
        `;
    }

    // Adicionar notas de SAÍDA
    for (const nota of notasSaida) {
        html += `
            <tr>
                <td><span style="background: #ef4444; color: white; padding: 3px 8px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">SAÍDA</span></td>
                <td style="font-size: 0.85em;">${nota.chave_nfe || ''}</td>
                <td>${nota.desc_evento || ''}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td>${nota.data || '-'}</td>
                <td>${nota.cfop || '-'}</td>
                <td>${nota.total_itens || 0}</td>
                <td>R$ ${formatNumber(nota.valor_total || 0)}</td>
            </tr>
        `;
    }

    tbody.innerHTML = html;
}

// Preencher tabela de notas
function fillNotasTable(tbodyId, notas, incluirDetalhes) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    if (notas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center;">Nenhuma nota encontrada</td></tr>';
        return;
    }

    let html = '';
    for (const nota of notas) {
        if (incluirDetalhes) {
            html += `
                <tr>
                    <td>${nota.chave_nfe || ''}</td>
                    <td>${nota.desc_evento || ''}</td>
                    <td>${nota.numero_nota || '-'}</td>
                    <td>${nota.data || '-'}</td>
                    <td>${nota.cfop || '-'}</td>
                    <td>${nota.total_itens || 0}</td>
                    <td>R$ ${formatNumber(nota.valor_total || 0)}</td>
                </tr>
            `;
        } else {
            html += `
                <tr>
                    <td>${nota.chave_nfe || ''}</td>
                    <td>${nota.desc_evento || ''}</td>
                </tr>
            `;
        }
    }
    tbody.innerHTML = html;
}

// Preencher tabela de notas ausentes do SPED (TIPO 2)
function fillAusentesTable(tbodyId, notas) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    if (notas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Nenhuma nota ausente</td></tr>';
        return;
    }

    let html = '';
    for (const nota of notas) {
        // Determinar status e estilo do badge
        const isInvalida = nota.invalida || false;
        const statusBadge = isInvalida
            ? '<span style="background: #dc2626; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">⚠️ Inválida</span>'
            : '<span style="background: #10b981; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">✅ OK</span>';

        html += `
            <tr>
                <td style="font-size: 0.85em; max-width: 300px; overflow: hidden; text-overflow: ellipsis;">${nota.chave_nfe || ''}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td>${nota.data || '-'}</td>
                <td>${statusBadge}</td>
            </tr>
        `;
    }
    tbody.innerHTML = html;
}

// Trocar de tab
function switchNotasTab(tabName) {
    // Remover classe active de todas as tabs
    const tabs = document.querySelectorAll('.tab-btn');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => tab.classList.remove('active'));
    contents.forEach(content => content.classList.remove('active'));

    // Adicionar classe active na tab selecionada
    const activeTab = document.querySelector(`.tab-btn[onclick*="${tabName}"]`);
    const activeContent = document.getElementById(`tab-${tabName}`);

    if (activeTab) activeTab.classList.add('active');
    if (activeContent) activeContent.classList.add('active');
}

// Fechar modal
function closeNotasNaoEscrituradasModal() {
    const modal = document.getElementById('notas-nao-escrituradas-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Exportar análise para Excel
async function exportNotasNaoEscrituradasExcel() {
    if (!analiseNotasNaoEscrituradas) return;

    showLoading(true);

    try {
        const response = await fetch('/export/notas-nao-escrituradas', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                analise: analiseNotasNaoEscrituradas,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `notas_nao_escrituradas_${anoReferencia.value}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage('Arquivo Excel exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ======== DIVERGÊNCIAS TRIBUTÁRIAS ========

// Event listener para o botão
if (divergenciasTributariasBtn) {
    divergenciasTributariasBtn.addEventListener('click', analisarDivergenciasTributarias);
}

// Função principal de análise
async function analisarDivergenciasTributarias() {
    // Validar planilha de saída obrigatória
    if (saidaPlanilhaCount === 0) {
        showMessage('Planilha de saídas é obrigatória para análise de divergências tributárias. Faça o upload da planilha de vendas.', 'error');
        return;
    }

    showLoading(true);

    try {
        // Primeiro, carregar meses disponíveis
        await carregarMesesDisponiveis();

        // Depois, executar a análise inicial (sem filtro de mês)
        await executarAnaliseDivergencias(null);

        // Abrir modal e renderizar resultados
        openDivergenciasTributariasModal();

    } catch (error) {
        showMessage('Erro ao analisar divergências: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

async function carregarMesesDisponiveis() {
    try {
        const response = await fetch('/meses-disponiveis', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const select = document.getElementById('filtro-mes-divergencia');
                select.innerHTML = '<option value="">📅 Todos os Meses</option>';

                data.meses.forEach(mes => {
                    const option = document.createElement('option');
                    option.value = mes.valor;
                    option.textContent = mes.label;
                    select.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Erro ao carregar meses disponíveis:', error);
    }
}

async function executarAnaliseDivergencias(mesFiltro) {
    const response = await fetch('/analise-divergencias-tributarias', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            chaves_nao_escrituradas: chavesNaoEscrituradas,
            mes_filtro: mesFiltro
        })
    });

    if (response.ok) {
        const data = await response.json();

        if (data.success) {
            analiseDivergenciasTributarias = data.analise;
            divergenciasFiltradas = data.analise.produtos || [];
            return true;
        } else {
            showMessage(data.error || 'Erro ao analisar divergências', 'error');
            return false;
        }
    } else {
        const data = await response.json();
        showMessage(data.error || 'Erro ao processar análise', 'error');
        return false;
    }
}

async function recarregarAnaliseDivergencias() {
    const mesFiltro = document.getElementById('filtro-mes-divergencia').value || null;

    showLoading(true);

    try {
        await executarAnaliseDivergencias(mesFiltro);

        // Resetar filtros de tipo, valor e busca
        document.getElementById('filtro-tipo-divergencia').value = 'TODOS';
        document.getElementById('filtro-valor-minimo').value = '';
        document.getElementById('filtro-busca-produto').value = '';

        // Re-renderizar
        renderizarResumoDivergencias();
        renderizarTabelaDivergencias();

    } catch (error) {
        showMessage('Erro ao recarregar análise: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Abrir modal de divergências
function openDivergenciasTributariasModal() {
    if (!analiseDivergenciasTributarias) return;

    const modal = document.getElementById('divergencias-tributarias-modal');
    modal.style.display = 'flex';

    // Linha de identificação do contribuinte
    const infoEl = document.getElementById('divergencias-contribuinte-info');
    if (infoEl && dadosContribuinte) {
        const partes = [];
        if (dadosContribuinte.razao_social) partes.push(`<b>Razão Social:</b> ${dadosContribuinte.razao_social}`);
        if (dadosContribuinte.cnpj) partes.push(`<b>CNPJ:</b> ${formatCNPJ(dadosContribuinte.cnpj)}`);
        if (dadosContribuinte.inscricao_estadual) partes.push(`<b>IE:</b> ${dadosContribuinte.inscricao_estadual}`);
        if (anoReferencia && anoReferencia.value) partes.push(`<b>Ano de Referência:</b> ${anoReferencia.value}`);
        infoEl.innerHTML = partes.join(' | ');
        infoEl.style.display = partes.length ? '' : 'none';
    }

    // Atualizar indicador de fontes com estatísticas
    atualizarIndicadorFontes();

    // Renderizar resumo por tipo
    renderizarResumoDivergencias();

    // Renderizar tabela de produtos
    renderizarTabelaDivergencias();
}

// Atualizar indicador de fontes com estatísticas de notas
function atualizarIndicadorFontes() {
    const stats = analiseDivergenciasTributarias.estatisticas_notas || {};
    const escrituradas = stats.total_escrituradas || 0;
    const naoEscrituradas = stats.total_nao_escrituradas || 0;

    const indicador = document.querySelector('.fontes-info');
    if (indicador) {
        if (naoEscrituradas > 0) {
            indicador.innerHTML = `
                ℹ️ Fontes: <strong>SPED Entradas</strong> + <strong>Planilha Saídas</strong>
                <span style="color: #059669; margin-left: 10px;">
                    | ${escrituradas} escrituradas
                </span>
                <span style="color: #dc2626; margin-left: 5px; cursor: pointer; text-decoration: underline;"
                      onclick="openNotasExcluidasDivergenciasModal()"
                      title="Clique para ver detalhes das notas excluídas">
                    | ${naoEscrituradas} não escrituradas excluídas 🔍
                </span>
            `;
        } else {
            indicador.innerHTML = `
                ℹ️ Fontes: <strong>SPED Entradas</strong> + <strong>Planilha Saídas</strong>
                <span style="color: #059669; margin-left: 10px;">
                    | ${escrituradas} notas escrituradas
                </span>
            `;
        }
    }
}

// Renderizar cards de resumo
function renderizarResumoDivergencias() {
    const stats = analiseDivergenciasTributarias.estatisticas_por_tipo || {};

    // Card ST
    const statST = stats['ENTRADA_NORMAL_SAIDA_ST'] || {quantidade: 0, valor_credito: 0};
    document.getElementById('count-st').textContent = statST.quantidade;
    document.getElementById('valor-st').textContent = formatCurrency(statST.valor_credito);

    // Card Isenta
    const statIsenta = stats['ENTRADA_NORMAL_SAIDA_ISENTA'] || {quantidade: 0, valor_credito: 0};
    document.getElementById('count-isenta').textContent = statIsenta.quantidade;
    document.getElementById('valor-isenta').textContent = formatCurrency(statIsenta.valor_credito);

    // Card Redução
    const statReducao = stats['ENTRADA_NORMAL_SAIDA_REDUCAO'] || {quantidade: 0, valor_credito: 0};
    document.getElementById('count-reducao').textContent = statReducao.quantidade;
    document.getElementById('valor-reducao').textContent = formatCurrency(statReducao.valor_credito);

    // Card Suspensa
    const statSuspensa = stats['ENTRADA_NORMAL_SAIDA_SUSPENSA'] || {quantidade: 0, valor_credito: 0};
    document.getElementById('count-suspensa').textContent = statSuspensa.quantidade;
    document.getElementById('valor-suspensa').textContent = formatCurrency(statSuspensa.valor_credito);
}

// Renderizar tabela de produtos com divergências
function renderizarTabelaDivergencias() {
    const tbody = document.getElementById('tbody-divergencias');
    tbody.innerHTML = '';

    if (!divergenciasFiltradas || divergenciasFiltradas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 40px;">Nenhuma divergência encontrada</td></tr>';
        return;
    }

    divergenciasFiltradas.forEach((produto, index) => {
        const row = document.createElement('tr');

        // Determinar classe do badge
        let badgeClass = 'badge-divergencia ';
        if (produto.tipo_divergencia === 'ENTRADA_NORMAL_SAIDA_ST') badgeClass += 'badge-st';
        else if (produto.tipo_divergencia === 'ENTRADA_NORMAL_SAIDA_ISENTA') badgeClass += 'badge-isenta';
        else if (produto.tipo_divergencia === 'ENTRADA_NORMAL_SAIDA_REDUCAO') badgeClass += 'badge-reducao';
        else badgeClass += 'badge-suspensa';

        row.innerHTML = `
            <td><span class="${badgeClass}">${produto.icone} ${produto.descricao_divergencia}</span></td>
            <td>${produto.codigo}</td>
            <td>${produto.descricao}</td>
            <td>${produto.resumo_entrada.csts_utilizados.join(', ')}</td>
            <td>${produto.resumo_saida.csts_utilizados.join(', ')}</td>
            <td>${produto.resumo_entrada.aliquota_media.toFixed(2)}%</td>
            <td>${produto.resumo_saida.aliquota_media.toFixed(2)}%</td>
            <td>${formatCurrency(produto.impacto_fiscal.valor_credito_entrada)}</td>
            <td><button class="btn-ver-detalhes" onclick="abrirDetalhesDivergencia(${index})">👁️ Ver Detalhes</button></td>
        `;

        tbody.appendChild(row);
    });
}

// Filtrar por tipo de divergência
function filtrarDivergenciasPorTipo() {
    const tipoSelecionado = document.getElementById('filtro-tipo-divergencia').value;

    if (tipoSelecionado === 'TODOS') {
        divergenciasFiltradas = analiseDivergenciasTributarias.produtos || [];
    } else {
        divergenciasFiltradas = (analiseDivergenciasTributarias.produtos || []).filter(
            p => p.tipo_divergencia === tipoSelecionado
        );
    }

    // Aplicar outros filtros
    aplicarFiltroValorMinimo();
}

// Filtrar por valor mínimo
function filtrarDivergenciasPorValor() {
    aplicarFiltroValorMinimo();
}

function aplicarFiltroValorMinimo() {
    const valorMinimo = parseFloat(document.getElementById('filtro-valor-minimo').value) || 0;

    if (valorMinimo > 0) {
        divergenciasFiltradas = divergenciasFiltradas.filter(
            p => p.impacto_fiscal.diferenca >= valorMinimo
        );
    }

    renderizarTabelaDivergencias();
}

// Buscar produto por código ou descrição
function buscarProdutoDivergencia() {
    const termo = document.getElementById('filtro-busca-produto').value.toLowerCase();

    if (!termo) {
        filtrarDivergenciasPorTipo();
        return;
    }

    divergenciasFiltradas = divergenciasFiltradas.filter(p =>
        p.codigo.toLowerCase().includes(termo) ||
        p.descricao.toLowerCase().includes(termo)
    );

    renderizarTabelaDivergencias();
}

// Agrupar notas por mês/ano
function agruparNotasPorMes(notas) {
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
                        'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    // Agrupar por mes_ano
    const grupos = {};

    notas.forEach(nota => {
        const mesAno = nota.mes_ano || 'Sem Data';
        if (!grupos[mesAno]) {
            grupos[mesAno] = [];
        }
        grupos[mesAno].push(nota);
    });

    // Converter para array e calcular subtotais
    const resultado = Object.keys(grupos).sort().map(mesAno => {
        const notasGrupo = grupos[mesAno];

        // Calcular subtotais
        let totalQtd = 0, totalValor = 0, totalIcms = 0;

        notasGrupo.forEach(nota => {
            totalQtd += nota.quantidade || 0;
            totalValor += nota.valor_item || 0;
            totalIcms += nota.valor_icms || 0;
        });

        // Calcular alíquota média ponderada
        const aliquotaMedia = totalValor > 0
            ? notasGrupo.reduce((sum, n) => sum + (n.aliquota_icms || 0) * (n.valor_item || 0), 0) / totalValor
            : 0;

        // Formatar label do mês
        let mesLabel = mesAno;
        if (mesAno !== 'Sem Data' && mesAno.includes('-')) {
            try {
                const [ano, mes] = mesAno.split('-');
                const mesNum = parseInt(mes);
                const mesNome = mesesNomes[mesNum - 1] || mes;
                mesLabel = `${mesNome}/${ano}`;
            } catch (e) {
                mesLabel = mesAno;
            }
        }

        // Ordenar notas do grupo por data de emissão (mais antiga primeiro)
        notasGrupo.sort((a, b) => {
            const da = a.data || '';
            const db = b.data || '';
            return da.localeCompare(db);
        });

        return {
            mesAno: mesAno,
            mesLabel: mesLabel,
            notas: notasGrupo,
            subtotais: {
                quantidade: totalQtd,
                valor: totalValor,
                icms: totalIcms,
                aliquota: aliquotaMedia
            }
        };
    });

    return resultado;
}

// Toggle expandir/recolher grupo de mês
function toggleGrupoMes(grupoId) {
    const detalhes = document.querySelectorAll(`.mes-grupo-${grupoId}`);
    const isVisible = detalhes[0] && detalhes[0].style.display !== 'none';

    // Alternar visibilidade
    detalhes.forEach(row => {
        row.style.display = isVisible ? 'none' : 'table-row';
    });

    // Alternar ícone
    const toggleIcon = event.currentTarget.querySelector('.mes-grupo-toggle');
    if (toggleIcon) {
        toggleIcon.textContent = isVisible ? '▶' : '▼';
    }
}

// Abrir modal de detalhes do produto (drill-down)
let produtoDivergenciaAtual = null;

function abrirDetalhesDivergencia(index) {
    const produto = divergenciasFiltradas[index];
    if (!produto) return;
    produtoDivergenciaAtual = produto;

    // Preencher informações básicas
    document.getElementById('detalhe-produto-codigo').textContent = produto.codigo;
    document.getElementById('detalhe-produto-descricao').textContent = produto.descricao;
    document.getElementById('detalhe-tipo-divergencia').textContent = produto.icone + ' ' + produto.descricao_divergencia;

    // Linha de identificação do contribuinte
    const detalheInfoEl = document.getElementById('detalhe-contribuinte-info');
    if (detalheInfoEl && dadosContribuinte) {
        const partes = [];
        if (dadosContribuinte.razao_social) partes.push(`<b>Razão Social:</b> ${dadosContribuinte.razao_social}`);
        if (dadosContribuinte.cnpj) partes.push(`<b>CNPJ:</b> ${formatCNPJ(dadosContribuinte.cnpj)}`);
        if (dadosContribuinte.inscricao_estadual) partes.push(`<b>IE:</b> ${dadosContribuinte.inscricao_estadual}`);
        if (anoReferencia && anoReferencia.value) partes.push(`<b>Ano de Referência:</b> ${anoReferencia.value}`);
        detalheInfoEl.innerHTML = partes.join(' | ');
        detalheInfoEl.style.display = partes.length ? '' : 'none';
    }

    // Preencher resumo de entrada
    const resumoEnt = produto.resumo_entrada;
    document.getElementById('detalhe-qtd-entrada').textContent = (resumoEnt.quantidade_total || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.getElementById('detalhe-valor-entrada').textContent = formatCurrency(resumoEnt.valor_total);
    document.getElementById('detalhe-icms-entrada').textContent = formatCurrency(resumoEnt.valor_icms_total);
    document.getElementById('detalhe-csts-entrada').textContent = resumoEnt.csts_utilizados.join(', ');

    // Preencher resumo de saída
    const resumoSai = produto.resumo_saida;
    document.getElementById('detalhe-qtd-saida').textContent = (resumoSai.quantidade_total || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.getElementById('detalhe-valor-saida').textContent = formatCurrency(resumoSai.valor_total);
    document.getElementById('detalhe-icms-saida').textContent = formatCurrency(resumoSai.valor_icms_total);
    document.getElementById('detalhe-csts-saida').textContent = resumoSai.csts_utilizados.join(', ');

    // Renderizar notas de entrada agrupadas por mês
    const tbodyEntrada = document.getElementById('tbody-notas-entrada-detalhe');
    tbodyEntrada.innerHTML = '';

    const entradasPorMes = agruparNotasPorMes(produto.entradas_detalhadas);
    entradasPorMes.forEach((grupo, index) => {
        // Linha de cabeçalho do mês (expansível)
        const rowHeader = document.createElement('tr');
        rowHeader.className = 'mes-grupo-header';
        rowHeader.innerHTML = `
            <td colspan="12" style="cursor: pointer; background: #f3f4f6; font-weight: 600; padding: 12px;">
                <span class="mes-grupo-toggle">▶</span>
                ${grupo.mesLabel} - ${grupo.notas.length} nota(s) -
                Qtd: ${(grupo.subtotais.quantidade || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} -
                BC ICMS: ${formatCurrency(grupo.subtotais.valor)} -
                ICMS: ${formatCurrency(grupo.subtotais.icms)}
            </td>
        `;
        rowHeader.onclick = () => toggleGrupoMes(`entrada-${index}`);
        tbodyEntrada.appendChild(rowHeader);

        // Linhas de notas individuais (inicialmente ocultas)
        grupo.notas.forEach(nota => {
            const aliquota = nota.aliquota_icms || 0;
            const rowNota = document.createElement('tr');
            rowNota.className = `mes-grupo-detalhe mes-grupo-entrada-${index}`;
            rowNota.style.display = 'none';
            rowNota.innerHTML = `
                <td>${formatarDataBR(nota.data)}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td style="font-size: 0.75em;">${nota.chave_nfe || '-'}</td>
                <td>${nota.cst_icms}</td>
                <td>${nota.cfop}</td>
                <td>${(nota.quantidade || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                <td>${formatCurrency(nota.vl_item || 0)}</td>
                <td>${formatCurrency(nota.valor_item)}</td>
                <td>${aliquota.toFixed(2)}%</td>
                <td>${formatCurrency(nota.valor_icms)}</td>
                <td>${formatCurrency(nota.base_icms_st || 0)}</td>
                <td>${formatCurrency(nota.valor_icms_st || 0)}</td>
            `;
            tbodyEntrada.appendChild(rowNota);
        });
    });

    // Renderizar notas de saída agrupadas por mês
    const tbodySaida = document.getElementById('tbody-notas-saida-detalhe');
    tbodySaida.innerHTML = '';

    const saidasPorMes = agruparNotasPorMes(produto.saidas_detalhadas);
    saidasPorMes.forEach((grupo, index) => {
        // Linha de cabeçalho do mês (expansível)
        const rowHeader = document.createElement('tr');
        rowHeader.className = 'mes-grupo-header';
        rowHeader.innerHTML = `
            <td colspan="12" style="cursor: pointer; background: #f3f4f6; font-weight: 600; padding: 12px;">
                <span class="mes-grupo-toggle">▶</span>
                ${grupo.mesLabel} - ${grupo.notas.length} nota(s) -
                Qtd: ${(grupo.subtotais.quantidade || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} -
                BC ICMS: ${formatCurrency(grupo.subtotais.valor)} -
                ICMS: ${formatCurrency(grupo.subtotais.icms)}
            </td>
        `;
        rowHeader.onclick = () => toggleGrupoMes(`saida-${index}`);
        tbodySaida.appendChild(rowHeader);

        // Linhas de notas individuais (inicialmente ocultas)
        grupo.notas.forEach(nota => {
            const aliquota = nota.aliquota_icms || 0;
            const rowNota = document.createElement('tr');
            rowNota.className = `mes-grupo-detalhe mes-grupo-saida-${index}`;
            rowNota.style.display = 'none';
            rowNota.innerHTML = `
                <td>${formatarDataBR(nota.data)}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td style="font-size: 0.75em;">${nota.chave_nfe || '-'}</td>
                <td>${nota.cst_icms}</td>
                <td>${nota.cfop}</td>
                <td>${(nota.quantidade || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                <td>${formatCurrency(nota.vl_item || 0)}</td>
                <td>${formatCurrency(nota.valor_item)}</td>
                <td>${aliquota.toFixed(2)}%</td>
                <td>${formatCurrency(nota.valor_icms)}</td>
                <td>${formatCurrency(nota.base_icms_st || 0)}</td>
                <td>${formatCurrency(nota.valor_icms_st || 0)}</td>
            `;
            tbodySaida.appendChild(rowNota);
        });
    });

    // Abrir modal
    document.getElementById('produto-divergencia-detalhes-modal').style.display = 'flex';
}

// Fechar modal de divergências
function closeDivergenciasTributariasModal() {
    document.getElementById('divergencias-tributarias-modal').style.display = 'none';

    // Resetar filtros
    document.getElementById('filtro-tipo-divergencia').value = 'TODOS';
    document.getElementById('filtro-valor-minimo').value = '';
    document.getElementById('filtro-busca-produto').value = '';
}

// Fechar modal de detalhes
function closeProdutoDivergenciaDetalhesModal() {
    document.getElementById('produto-divergencia-detalhes-modal').style.display = 'none';
}

// Abrir modal de notas excluídas da análise de divergências
function openNotasExcluidasDivergenciasModal() {
    if (!analiseDivergenciasTributarias || !analiseDivergenciasTributarias.notas_excluidas) {
        showMessage('Nenhuma nota excluída encontrada', 'warning');
        return;
    }

    const notasExcluidas = analiseDivergenciasTributarias.notas_excluidas || [];

    console.log('=== NOTAS EXCLUÍDAS DA ANÁLISE ===');
    console.log('Total de notas excluídas:', notasExcluidas.length);

    // Identificar tipo de cada nota (Tipo 1: evento fiscal, Tipo 2: ausente SPED)
    const notasComTipo = notasExcluidas.map(nota => {
        const chave = nota.chave_nfe.toUpperCase();
        let motivo = '🔵 Ausente do SPED (Tipo 2)';  // Default: Tipo 2
        let tipoCategoria = 2;

        // Verificar se está em analiseNotasNaoEscrituradas para identificar Tipo 1
        if (analiseNotasNaoEscrituradas) {
            const entrada = analiseNotasNaoEscrituradas.entrada || {};
            const saida = analiseNotasNaoEscrituradas.saida || {};

            // Verificar nas notas inválidas de saída (Tipo 1)
            const notasInvalidasSaida = [
                ...(saida.no_sped || []),
                ...(saida.na_planilha || []),
                ...(saida.fora_sped || []),
                ...(saida.fora_planilha || [])
            ];

            const notaInvalida = notasInvalidasSaida.find(n => n.chave_nfe && n.chave_nfe.toUpperCase() === chave);

            if (notaInvalida && notaInvalida.desc_evento) {
                motivo = `⚠️ Evento: ${notaInvalida.desc_evento}`;
                tipoCategoria = 1;
            }
        }

        return {
            ...nota,
            motivo: motivo,
            tipo: tipoCategoria
        };
    });

    // Calcular estatísticas
    const tipo1 = notasComTipo.filter(n => n.tipo === 1).length;
    const tipo2 = notasComTipo.filter(n => n.tipo === 2).length;

    // Preencher estatísticas
    document.getElementById('stat-excluidas-total').textContent = notasExcluidas.length;
    document.getElementById('stat-excluidas-tipo1').textContent = tipo1;
    document.getElementById('stat-excluidas-tipo2').textContent = tipo2;

    // Preencher tabela
    fillNotasExcluidasDivergenciasTable(notasComTipo);

    // Abrir modal
    document.getElementById('notas-excluidas-divergencias-modal').style.display = 'flex';
}

// Preencher tabela de notas excluídas
function fillNotasExcluidasDivergenciasTable(notas) {
    const tbody = document.getElementById('tbody-notas-excluidas-divergencias');
    if (!tbody) return;

    if (notas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Nenhuma nota excluída</td></tr>';
        return;
    }

    let html = '';
    for (const nota of notas) {
        // Determinar cor do badge baseado no tipo
        const badgeColor = nota.tipo === 1 ? '#ef4444' : '#3b82f6';

        html += `
            <tr>
                <td style="font-size: 0.85em; max-width: 300px; overflow: hidden; text-overflow: ellipsis;">${nota.chave_nfe || ''}</td>
                <td>${nota.numero_nota || '-'}</td>
                <td>${nota.data || '-'}</td>
                <td><span style="background: ${badgeColor}; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: 600;">${nota.motivo}</span></td>
            </tr>
        `;
    }
    tbody.innerHTML = html;
}

// Fechar modal de notas excluídas
function closeNotasExcluidasDivergenciasModal() {
    document.getElementById('notas-excluidas-divergencias-modal').style.display = 'none';
}

// Exportar para Excel
async function exportarDivergenciasExcel() {
    if (!analiseDivergenciasTributarias) return;

    showLoading(true);

    try {
        const response = await fetch('/export/divergencias-tributarias', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                analise: analiseDivergenciasTributarias,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `divergencias_tributarias_${anoReferencia.value}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            showMessage('Arquivo Excel exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Exportar Produtos com Divergências para PDF
async function exportarDivergenciasPDF() {
    if (!analiseDivergenciasTributarias) return;

    showLoading(true);

    try {
        const response = await fetch('/export/divergencias-tributarias-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                analise: analiseDivergenciasTributarias,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `divergencias_tributarias_${anoReferencia.value}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showMessage('PDF exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar PDF', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar PDF: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Exportar Detalhes da Divergência para PDF
async function exportarDetalhesDivergenciaPDF() {
    if (!produtoDivergenciaAtual) return;

    showLoading(true);

    try {
        const response = await fetch('/export/detalhe-divergencia-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                produto: produtoDivergenciaAtual,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `detalhe_divergencia_${produtoDivergenciaAtual.codigo}_${anoReferencia.value}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showMessage('PDF exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar PDF', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar PDF: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// Exportar Detalhes da Divergência para Excel
async function exportarDetalhesDivergenciaExcel() {
    if (!produtoDivergenciaAtual) return;

    showLoading(true);

    try {
        const response = await fetch('/export/detalhe-divergencia-excel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                produto: produtoDivergenciaAtual,
                ano_referencia: anoReferencia.value,
                dados_contribuinte: dadosContribuinte
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `detalhe_divergencia_${produtoDivergenciaAtual.codigo}_${anoReferencia.value}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showMessage('Excel exportado com sucesso!', 'success');
        } else {
            const data = await response.json();
            showMessage(data.error || 'Erro ao exportar Excel', 'error');
        }
    } catch (error) {
        showMessage('Erro ao exportar Excel: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ====================================
// OPERAÇÕES INTERNAS (Emitente = Destinatário)
// ====================================

let analiseOperacoesInternas = null;
let operacoesInternasData = [];
let dadosRecalculo = null;  // Dados completos para recálculo de inventário
let paginaAtualOperacoes = 1;
let itensPorPaginaOperacoes = 20;  // Reduzido para 20 itens por performance

// Função auxiliar para formatar valores monetários
function formatarMoeda(valor) {
    if (!valor && valor !== 0) return 'R$ 0,00';
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(valor);
}

// Função auxiliar para formatar data no padrão DD/MM/YYYY
function formatarDataBR(data) {
    if (!data) return '-';

    // Converter para string se não for
    const dataStr = String(data);

    // Se já estiver no formato DD/MM/YYYY, retorna como está
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataStr)) {
        return dataStr;
    }

    // Tentar converter outros formatos
    try {
        // Formato DDMMYYYY (sem separadores) - ex: 08012021
        if (/^\d{8}$/.test(dataStr)) {
            const dia = dataStr.substring(0, 2);
            const mes = dataStr.substring(2, 4);
            const ano = dataStr.substring(4, 8);
            return `${dia}/${mes}/${ano}`;
        }

        // Formato YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}/.test(dataStr)) {
            const partes = dataStr.split('-');
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }

        // Formato DD/MM/YY
        if (/^\d{2}\/\d{2}\/\d{2}$/.test(dataStr)) {
            const partes = dataStr.split('/');
            return `${partes[0]}/${partes[1]}/20${partes[2]}`;
        }

        // Tentar criar Date object
        const date = new Date(dataStr);
        if (!isNaN(date.getTime())) {
            const dia = String(date.getDate()).padStart(2, '0');
            const mes = String(date.getMonth() + 1).padStart(2, '0');
            const ano = date.getFullYear();
            return `${dia}/${mes}/${ano}`;
        }
    } catch (e) {
        console.warn('Erro ao formatar data:', data, e);
    }

    return dataStr; // Retorna original se não conseguir converter
}

function exibirBotaoOperacoesInternas(analise) {
    if (!analise || !analise.total_operacoes || analise.total_operacoes === 0) {
        return;
    }
    analiseOperacoesInternas = analise;
    window.analiseOperacoesInternas = analise; // Expor no window para backup
    operacoesInternasData = analise.operacoes || [];
    const btn = document.getElementById('operacoes-internas-btn');
    if (btn) {
        btn.style.display = 'inline-flex';
    }
    console.log(`🏢 Operações internas detectadas: ${analise.total_operacoes}`);
}

function openOperacoesInternasModal() {
    console.log('🏢 [DEBUG] openOperacoesInternasModal() chamada');
    console.log('🏢 [DEBUG] analiseOperacoesInternas:', analiseOperacoesInternas);

    if (!analiseOperacoesInternas) {
        console.log('🏢 [DEBUG] Nenhuma análise disponível - abortando');
        showMessage('Nenhuma operação interna detectada', 'info');
        return;
    }

    // Resetar para primeira página
    paginaAtualOperacoes = 1;

    console.log('🏢 [DEBUG] Preenchendo resumo...');
    preencherResumoOperacoes();

    console.log('🏢 [DEBUG] Preenchendo detalhamento por tipo...');
    preencherDetalhamentoPorTipo();

    // Exibir aviso se grande volume
    const totalOps = analiseOperacoesInternas.total_operacoes || 0;
    const avisoVolume = document.getElementById('op-aviso-volume');
    if (avisoVolume) {
        if (totalOps > 1000) {
            document.getElementById('op-total-detectadas').textContent = totalOps.toLocaleString('pt-BR');
            avisoVolume.style.display = 'flex';
        } else {
            avisoVolume.style.display = 'none';
        }
    }

    console.log('🏢 [DEBUG] Renderizando tabela...');
    renderizarTabelaOperacoes();

    console.log('🏢 [DEBUG] Mostrando modal...');
    const modal = document.getElementById('operacoes-internas-modal');
    if (modal) {
        modal.style.display = 'flex';
        console.log('🏢 [DEBUG] Modal exibido com sucesso!');
    } else {
        console.error('🏢 [DEBUG] Elemento modal não encontrado!');
    }
}

function closeOperacoesInternasModal() {
    document.getElementById('operacoes-internas-modal').style.display = 'none';
}

function preencherResumoOperacoes() {
    const stats = analiseOperacoesInternas.estatisticas || {};
    const porConfianca = stats.por_confianca || {};
    document.getElementById('op-resumo-alta').textContent = porConfianca.ALTA || 0;
    document.getElementById('op-resumo-media').textContent = porConfianca.MÉDIA || 0;
    document.getElementById('op-resumo-baixa').textContent = porConfianca.BAIXA || 0;
}

function preencherDetalhamentoPorTipo() {
    const stats = analiseOperacoesInternas.estatisticas || {};
    const porTipo = stats.por_tipo || {};
    document.getElementById('op-tipo-importacao').textContent = porTipo.IMPORTACAO || 0;
    document.getElementById('op-tipo-transferencia').textContent = porTipo.TRANSFERENCIA || 0;
    document.getElementById('op-tipo-devolucao').textContent = porTipo.DEVOLUCAO || 0;
    document.getElementById('op-tipo-uso_consumo').textContent = porTipo.USO_CONSUMO || 0;
    document.getElementById('op-tipo-remessa_retorno').textContent = porTipo.REMESSA_RETORNO || 0;
    document.getElementById('op-tipo-outra').textContent = porTipo.OUTRA || 0;
}

function renderizarTabelaOperacoes() {
    console.log('🏢 [DEBUG] Iniciando renderização da tabela...');
    console.log('🏢 [DEBUG] operacoesInternasData.length:', operacoesInternasData.length);
    console.log('🏢 [DEBUG] Primeiras 3 operações:', operacoesInternasData.slice(0, 3));
    const startTime = performance.now();

    const tbody = document.getElementById('operacoes-table-body');
    if (!tbody) {
        console.error('🏢 [DEBUG] tbody não encontrado!');
        return;
    }
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">⏳ Carregando dados...</td></tr>';

    const filtradas = filtrarOperacoes();
    console.log(`🏢 [DEBUG] Total filtradas: ${filtradas.length}`);
    console.log(`🏢 [DEBUG] Primeiras 3 filtradas:`, filtradas.slice(0, 3));

    // Calcular paginação
    const totalPaginas = Math.ceil(filtradas.length / itensPorPaginaOperacoes);
    const inicio = (paginaAtualOperacoes - 1) * itensPorPaginaOperacoes;
    const fim = inicio + itensPorPaginaOperacoes;
    const paginadas = filtradas.slice(inicio, fim);

    console.log(`🏢 [DEBUG] Renderizando página ${paginaAtualOperacoes}/${totalPaginas} (${paginadas.length} itens)`);

    // Renderizar de forma assíncrona para não travar o navegador
    setTimeout(() => {
        console.log('🏢 [DEBUG] Dentro do setTimeout - iniciando renderização...');
        tbody.innerHTML = '';
        const fragment = document.createDocumentFragment();

        console.log('🏢 [DEBUG] Criando elementos DOM...');
        console.log('🏢 [DEBUG] Total a processar:', paginadas.length);

        paginadas.forEach((op, index) => {
            if (index % 5 === 0) {
                console.log(`🏢 [DEBUG] Processando item ${index + 1}/${paginadas.length}`);
            }
            try {
                const tr = document.createElement('tr');
                const tdCheck = document.createElement('td');
                tdCheck.style.textAlign = 'center';
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = op.incluir_inventario || false;
                checkbox.onchange = () => toggleIncluirOperacao(op.chave_nfe, checkbox.checked);
                tdCheck.appendChild(checkbox);
                tr.appendChild(tdCheck);
                const tdConfianca = document.createElement('td');
                const badgeConfianca = document.createElement('span');
                badgeConfianca.className = 'badge-confianca badge-' + op.confianca.toLowerCase();
                badgeConfianca.textContent = op.confianca;
                tdConfianca.appendChild(badgeConfianca);
                tr.appendChild(tdConfianca);
                const tdTipo = document.createElement('td');
                const badgeTipo = document.createElement('span');
                badgeTipo.className = 'badge-tipo badge-' + op.tipo_operacao.toLowerCase();
                const icone = getTipoIcone(op.tipo_operacao);
                badgeTipo.textContent = icone + ' ' + op.tipo_operacao;
                tdTipo.appendChild(badgeTipo);
                tr.appendChild(tdTipo);
                const tdNumero = document.createElement('td');
                tdNumero.textContent = op.numero_nota || '-';
                tr.appendChild(tdNumero);
                const tdData = document.createElement('td');
                tdData.textContent = formatarDataBR(op.data);
                tr.appendChild(tdData);
                const tdChave = document.createElement('td');
                tdChave.textContent = op.chave_nfe || '-';
                tr.appendChild(tdChave);
                const tdValor = document.createElement('td');
                tdValor.textContent = formatarMoeda(op.valor_total || 0);
                tdValor.style.textAlign = 'right';
                tr.appendChild(tdValor);
                const tdPontos = document.createElement('td');
                tdPontos.textContent = op.pontos || 0;
                tdPontos.style.textAlign = 'center';
                tdPontos.style.fontWeight = 'bold';
                tr.appendChild(tdPontos);
                const tdMotivos = document.createElement('td');
                if (op.motivos && op.motivos.length > 0) {
                    const ul = document.createElement('ul');
                    ul.className = 'motivos-lista';
                    ul.style.margin = '0';
                    ul.style.paddingLeft = '20px';
                    op.motivos.forEach(motivo => {
                        const li = document.createElement('li');
                        li.textContent = motivo;
                        ul.appendChild(li);
                    });
                    tdMotivos.appendChild(ul);
                } else {
                    tdMotivos.textContent = '-';
                }
                tr.appendChild(tdMotivos);
                fragment.appendChild(tr);
            } catch (error) {
                console.error(`🏢 [DEBUG] Erro ao renderizar item ${index}:`, error, op);
            }
    });

        console.log('🏢 [DEBUG] Adicionando elementos ao DOM...');
        console.log('🏢 [DEBUG] Fragment tem', fragment.childElementCount, 'elementos');
        tbody.appendChild(fragment);
        console.log('🏢 [DEBUG] tbody agora tem', tbody.children.length, 'linhas');

        const endTime = performance.now();
        console.log(`🏢 [DEBUG] Tabela renderizada em ${(endTime - startTime).toFixed(2)}ms`);

        atualizarContadores(paginadas.length, filtradas.length);
        atualizarControlesPaginacao(filtradas.length);
    }, 10); // Pequeno delay para dar tempo de atualizar a UI
}

function filtrarOperacoes() {
    let filtradas = [...operacoesInternasData];
    const filtroTipo = document.getElementById('op-filtro-tipo');
    if (filtroTipo && filtroTipo.value) {
        filtradas = filtradas.filter(op => op.tipo_operacao === filtroTipo.value);
    }
    const filtroConfianca = document.getElementById('op-filtro-confianca');
    if (filtroConfianca && filtroConfianca.value) {
        filtradas = filtradas.filter(op => op.confianca === filtroConfianca.value);
    }
    const filtroBusca = document.getElementById('op-filtro-busca');
    if (filtroBusca && filtroBusca.value) {
        const busca = filtroBusca.value.toLowerCase();
        filtradas = filtradas.filter(op => {
            const numero = (op.numero_nota || '').toLowerCase();
            const chave = (op.chave_nfe || '').toLowerCase();
            return numero.includes(busca) || chave.includes(busca);
        });
    }
    return filtradas;
}

function filtrarOperacoesInternas() {
    paginaAtualOperacoes = 1;  // Reset para primeira página ao filtrar
    renderizarTabelaOperacoes();
}

function atualizarControlesPaginacao(totalFiltradas) {
    const totalPaginas = Math.ceil(totalFiltradas / itensPorPaginaOperacoes);
    const paginacao = document.getElementById('op-paginacao');
    if (!paginacao) return;

    if (totalPaginas <= 1) {
        paginacao.style.display = 'none';
        return;
    }

    paginacao.style.display = 'flex';
    document.getElementById('op-pagina-atual').textContent = paginaAtualOperacoes;
    document.getElementById('op-total-paginas').textContent = totalPaginas;

    const btnPrimeira = document.getElementById('op-btn-primeira');
    const btnAnterior = document.getElementById('op-btn-anterior');
    const btnProxima = document.getElementById('op-btn-proxima');
    const btnUltima = document.getElementById('op-btn-ultima');

    btnPrimeira.disabled = paginaAtualOperacoes === 1;
    btnAnterior.disabled = paginaAtualOperacoes === 1;
    btnProxima.disabled = paginaAtualOperacoes === totalPaginas;
    btnUltima.disabled = paginaAtualOperacoes === totalPaginas;
}

function irParaPaginaOperacoes(pagina) {
    const filtradas = filtrarOperacoes();
    const totalPaginas = Math.ceil(filtradas.length / itensPorPaginaOperacoes);

    if (pagina === 'primeira') {
        paginaAtualOperacoes = 1;
    } else if (pagina === 'anterior') {
        paginaAtualOperacoes = Math.max(1, paginaAtualOperacoes - 1);
    } else if (pagina === 'proxima') {
        paginaAtualOperacoes = Math.min(totalPaginas, paginaAtualOperacoes + 1);
    } else if (pagina === 'ultima') {
        paginaAtualOperacoes = totalPaginas;
    } else if (typeof pagina === 'number') {
        paginaAtualOperacoes = Math.max(1, Math.min(totalPaginas, pagina));
    }

    renderizarTabelaOperacoes();
}

function toggleIncluirOperacao(chave, incluir) {
    const operacao = operacoesInternasData.find(op => op.chave_nfe === chave);
    if (operacao) {
        operacao.incluir_inventario = incluir;
        atualizarContadores();
    }
}

function aplicarConfigTipo(tipo, incluir) {
    operacoesInternasData.forEach(op => {
        if (op.tipo_operacao === tipo) {
            op.incluir_inventario = incluir;
        }
    });
    renderizarTabelaOperacoes();
}

function atualizarContadores(exibidas, totalFiltradas) {
    if (exibidas !== null && exibidas !== undefined) {
        document.getElementById('op-contador-exibidas').textContent = exibidas;
    }
    // Mostra total filtradas se fornecido, senão mostra total geral
    const total = totalFiltradas !== null && totalFiltradas !== undefined ? totalFiltradas : operacoesInternasData.length;
    document.getElementById('op-contador-total').textContent = total;
    const incluir = operacoesInternasData.filter(op => op.incluir_inventario).length;
    document.getElementById('op-contador-incluir').textContent = incluir;
}

async function aplicarOperacoesInternas() {
    // Validar dados necessários
    if (!analiseOperacoesInternas) {
        showMessage('Análise de operações internas não disponível.', 'error');
        return;
    }

    // Obter chaves marcadas para incluir
    const chavesIncluir = operacoesInternasData
        .filter(op => op.incluir_inventario)
        .map(op => op.chave_nfe);

    console.log('🏢 Aplicando operações internas: ' + chavesIncluir.length + ' marcadas para incluir');

    // Fechar modal
    closeOperacoesInternasModal();

    // Mostrar loading
    showLoading(true);

    try {
        // Chamar endpoint de recálculo
        const response = await fetch('/recalcular_inventario', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                chaves_incluir: chavesIncluir,
                ano_referencia: anoReferencia.value
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Atualizar inventário com dados recalculados
            inventoryData = data.inventario;

            // Aplicar filtro atual e renderizar
            applyCurrentFilter();

            // Atualizar estatísticas
            updateStatistics(inventoryData);

            // Atualizar resumo ST
            updateSTSummary(inventoryData);

            // Mostrar estatísticas do recálculo
            const stats = data.estatisticas_recalculo || {};
            const msg = `✅ Inventário recalculado com sucesso!\n\n` +
                        `📊 Estatísticas do Recálculo:\n` +
                        `• Operações internas detectadas: ${stats.operacoes_internas_total || 0}\n` +
                        `• Operações incluídas no cálculo: ${stats.operacoes_incluidas || 0}\n` +
                        `• Operações excluídas do cálculo: ${stats.operacoes_excluidas || 0}\n\n` +
                        `📦 Total de produtos no inventário: ${data.total_produtos}`;

            showMessage(msg, 'success');
        } else {
            showMessage(data.error || 'Erro ao recalcular inventário', 'error');
        }
    } catch (error) {
        console.error('Erro ao recalcular inventário:', error);
        showMessage('Erro ao recalcular inventário: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

function getTipoIcone(tipo) {
    const icones = {
        'IMPORTACAO': '📦',
        'TRANSFERENCIA': '🔄',
        'DEVOLUCAO': '↩️',
        'USO_CONSUMO': '🔧',
        'REMESSA_RETORNO': '🔀',
        'OUTRA': '🏢'
    };
    return icones[tipo] || '🏢';
}

// Exportar Operações Internas para Excel
function exportarOperacoesExcel() {
    if (!operacoesInternasData || operacoesInternasData.length === 0) {
        showMessage('Nenhuma operação interna para exportar', 'warning');
        return;
    }

    try {
        // Preparar dados para Excel
        const dadosExcel = operacoesInternasData.map(op => ({
            'Incluir': op.incluir_inventario ? 'SIM' : 'NÃO',
            'Confiança': op.confianca,
            'Tipo': op.tipo_operacao,
            'Nº NF': op.numero_nota || '-',
            'Data': formatarDataBR(op.data),
            'Chave NFe': op.chave_nfe || '-',
            'Valor': op.valor_total || 0,
            'Pontos': op.pontos || 0,
            'Motivos': op.motivos ? op.motivos.join('; ') : '-',
            'CFOP': op.cfop || '-',
            'Participante': op.participante_nome || '-',
            'Participante CNPJ': op.participante_cnpj || '-',
            'Fonte': op.fonte || '-'
        }));

        // Criar worksheet
        const ws = XLSX.utils.json_to_sheet(dadosExcel);

        // Ajustar larguras das colunas
        ws['!cols'] = [
            { wch: 8 },  // Incluir
            { wch: 12 }, // Confiança
            { wch: 15 }, // Tipo
            { wch: 10 }, // Nº NF
            { wch: 12 }, // Data
            { wch: 48 }, // Chave NFe
            { wch: 15 }, // Valor
            { wch: 8 },  // Pontos
            { wch: 50 }, // Motivos
            { wch: 8 },  // CFOP
            { wch: 30 }, // Participante
            { wch: 18 }, // Participante CNPJ
            { wch: 20 }  // Fonte
        ];

        // Criar workbook
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Operações Internas');

        // Gerar nome do arquivo
        const dataHoje = new Date().toISOString().split('T')[0];
        const nomeArquivo = `Operacoes_Internas_${dataHoje}.xlsx`;

        // Download
        XLSX.writeFile(wb, nomeArquivo);
        showMessage(`Arquivo ${nomeArquivo} exportado com sucesso!`, 'success');
    } catch (error) {
        console.error('Erro ao exportar Excel:', error);
        showMessage('Erro ao exportar para Excel: ' + error.message, 'error');
    }
}

// Exportar Operações Internas para PDF
function exportarOperacoesPDF() {
    if (!operacoesInternasData || operacoesInternasData.length === 0) {
        showMessage('Nenhuma operação interna para exportar', 'warning');
        return;
    }

    try {
        // Importar jsPDF e autoTable (assumindo que estão carregados)
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4'); // Landscape para tabela larga

        // Título
        doc.setFontSize(16);
        doc.text('Operações Internas Detectadas (Emitente = Destinatário)', 14, 15);

        // Subtítulo com data
        doc.setFontSize(10);
        const dataHoje = new Date().toLocaleDateString('pt-BR');
        doc.text(`Data: ${dataHoje}`, 14, 22);
        doc.text(`Total de Operações: ${operacoesInternasData.length}`, 14, 27);

        // Preparar dados para tabela
        const dadosTabela = operacoesInternasData.map(op => [
            op.incluir_inventario ? 'SIM' : 'NÃO',
            op.confianca,
            op.tipo_operacao,
            op.numero_nota || '-',
            formatarDataBR(op.data),
            op.chave_nfe || '-',
            formatarMoeda(op.valor_total || 0),
            op.pontos || 0,
            op.motivos ? op.motivos.join('; ') : '-'
        ]);

        // Adicionar tabela
        doc.autoTable({
            startY: 32,
            head: [['Inc?', 'Conf.', 'Tipo', 'Nº NF', 'Data', 'Chave NFe', 'Valor', 'Pts', 'Motivos']],
            body: dadosTabela,
            styles: {
                fontSize: 7,
                cellPadding: 2
            },
            headStyles: {
                fillColor: [102, 126, 234],
                textColor: 255,
                fontStyle: 'bold'
            },
            columnStyles: {
                0: { cellWidth: 10 },  // Inc?
                1: { cellWidth: 15 },  // Conf.
                2: { cellWidth: 20 },  // Tipo
                3: { cellWidth: 15 },  // Nº NF
                4: { cellWidth: 18 },  // Data
                5: { cellWidth: 80, fontSize: 6 },  // Chave NFe
                6: { cellWidth: 22, halign: 'right' },  // Valor
                7: { cellWidth: 10, halign: 'center' },  // Pts
                8: { cellWidth: 60 }   // Motivos
            },
            margin: { top: 32, left: 14, right: 14 }
        });

        // Rodapé
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.text(`Página ${i} de ${pageCount}`, doc.internal.pageSize.getWidth() - 30, doc.internal.pageSize.getHeight() - 10);
        }

        // Gerar nome do arquivo
        const dataArquivo = new Date().toISOString().split('T')[0];
        const nomeArquivo = `Operacoes_Internas_${dataArquivo}.pdf`;

        // Download
        doc.save(nomeArquivo);
        showMessage(`Arquivo ${nomeArquivo} exportado com sucesso!`, 'success');
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        showMessage('Erro ao exportar para PDF. Verifique se as bibliotecas jsPDF e autoTable estão carregadas.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const btn = document.getElementById('operacoes-internas-btn');
    if (btn) {
        console.log('🏢 [DEBUG] Event listener registrado para botão Operações Internas');
        btn.addEventListener('click', function() {
            console.log('🏢 [DEBUG] Botão Operações Internas clicado!');
            openOperacoesInternasModal();
        });
    } else {
        console.error('🏢 [DEBUG] Botão Operações Internas não encontrado no DOM!');
    }

    // Event listeners para backup
    const carregarBackupBtn = document.getElementById('carregar-backup-btn');
    if (carregarBackupBtn) {
        carregarBackupBtn.addEventListener('click', openBackupModal);
    }

    const salvarBackupBtn = document.getElementById('salvar-backup-btn');
    if (salvarBackupBtn) {
        salvarBackupBtn.addEventListener('click', openSalvarBackupModal);
    }

    const backupFileInput = document.getElementById('backup-file-input');
    if (backupFileInput) {
        backupFileInput.addEventListener('change', handleBackupFileSelect);
    }

    // Event listener para histórico de transferências
    const historicoBtn = document.getElementById('historico-transferencias-btn');
    if (historicoBtn) {
        historicoBtn.addEventListener('click', openHistoricoTransferenciasModal);
    }
});


// ==================== FUNCOES DE HISTORICO DE TRANSFERENCIAS ====================

/**
 * Abre o modal de histórico de transferências
 */
async function openHistoricoTransferenciasModal() {
    document.getElementById('historico-transferencias-modal').style.display = 'flex';
    await carregarHistoricoTransferencias();
}

/**
 * Fecha o modal de histórico de transferências
 */
function closeHistoricoTransferenciasModal() {
    document.getElementById('historico-transferencias-modal').style.display = 'none';
}

/**
 * Carrega o histórico de transferências do servidor
 */
async function carregarHistoricoTransferencias() {
    const tbody = document.getElementById('tbody-historico-transferencias');
    tbody.innerHTML = '<tr><td colspan="6" class="historico-empty">Carregando...</td></tr>';

    try {
        const response = await fetch('/historico-transferencias');
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Erro ao carregar histórico');
        }

        const historico = data.historico || [];
        historicoTransferenciasData = historico;

        // Atualizar estatísticas
        let totalItens = 0;
        let transferencias = 0;
        let delecoes = 0;

        historico.forEach(item => {
            totalItens += item.quantidade_itens || item.codigos?.length || 0;
            if (item.tipo === 'TRANSFERENCIA' || !item.tipo) transferencias++;
            if (item.tipo === 'DELECAO') delecoes++;
        });

        document.getElementById('hist-total-movimentacoes').textContent = historico.length;
        document.getElementById('hist-total-itens').textContent = totalItens;
        document.getElementById('hist-transferencias').textContent = transferencias;
        document.getElementById('hist-delecoes').textContent = delecoes;

        // Preencher tabela
        if (historico.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="historico-empty">Nenhuma movimentação registrada</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        historico.slice().reverse().forEach(item => {
            const tr = document.createElement('tr');

            // Formatar data (formato: dd/mm/yyyy hh:mm:ss)
            let dataFormatada = '-';
            if (item.data_hora) {
                // Extrair apenas a data (dd/mm/yyyy), sem a hora
                const partes = item.data_hora.split(' ');
                dataFormatada = partes[0] || item.data_hora;
            }

            // Classe do tipo
            let tipoClass = 'tipo-transferencia';
            let tipoTexto = item.tipo || 'TRANSFERENCIA';
            if (item.tipo === 'DELECAO') {
                tipoClass = 'tipo-delecao';
                tipoTexto = 'DELEÇÃO';
            } else if (item.tipo === 'RESTAURACAO') {
                tipoClass = 'tipo-restauracao';
                tipoTexto = 'RESTAURAÇÃO';
            } else {
                tipoTexto = 'TRANSFERÊNCIA';
            }

            // Formatar códigos - mostrar TODOS os códigos
            const codigos = item.codigos || [];
            const codigosTexto = codigos.join(', ');

            tr.innerHTML = `
                <td>${item.id || '-'}</td>
                <td>${dataFormatada}</td>
                <td><span class="${tipoClass}">${tipoTexto}</span></td>
                <td>${item.origem || '-'}</td>
                <td>${item.destino_nome || item.destino || '-'}</td>
                <td class="codigos-lista">${codigosTexto || '-'}</td>
                <td>${item.desfeito ? '<span style="color:#64748b;">Desfeito</span>' : `<button class="btn btn-sm btn-warning" onclick="desfazerTransferencia(${item.id})" title="Desfazer esta operação">↩ Desfazer</button>`}</td>
            `;
            tbody.appendChild(tr);
        });

    } catch (error) {
        console.error('Erro ao carregar histórico:', error);
        tbody.innerHTML = `<tr><td colspan="7" class="historico-empty" style="color: #dc2626;">Erro: ${error.message}</td></tr>`;
    }
}

/**
 * Exporta histórico de movimentações para Excel
 */
function exportarHistoricoExcel() {
    if (!historicoTransferenciasData || historicoTransferenciasData.length === 0) {
        showMessage('Nenhuma movimentação para exportar', 'warning');
        return;
    }

    try {
        const dadosExcel = historicoTransferenciasData.slice().reverse().map(item => {
            let tipoTexto = 'TRANSFERÊNCIA';
            if (item.tipo === 'DELECAO') tipoTexto = 'DELEÇÃO';
            else if (item.tipo === 'RESTAURACAO') tipoTexto = 'RESTAURAÇÃO';

            return {
                'ID': item.id || '-',
                'Data': item.data_hora || '-',
                'Tipo': tipoTexto,
                'Origem': item.origem || '-',
                'Destino': item.destino_nome || item.destino || '-',
                'Códigos': (item.codigos || []).join(', '),
                'Status': item.desfeito ? 'Desfeito' : 'Ativo'
            };
        });

        const ws = XLSX.utils.json_to_sheet(dadosExcel);
        ws['!cols'] = [
            { wch: 6 },   // ID
            { wch: 20 },  // Data
            { wch: 16 },  // Tipo
            { wch: 25 },  // Origem
            { wch: 25 },  // Destino
            { wch: 60 },  // Códigos
            { wch: 10 }   // Status
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Histórico Movimentações');

        const dataHoje = new Date().toISOString().split('T')[0];
        XLSX.writeFile(wb, `Historico_Movimentacoes_${dataHoje}.xlsx`);
        showMessage('Arquivo Excel exportado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao exportar Excel:', error);
        showMessage('Erro ao exportar para Excel: ' + error.message, 'error');
    }
}

/**
 * Exporta histórico de movimentações para PDF
 */
function exportarHistoricoPDF() {
    if (!historicoTransferenciasData || historicoTransferenciasData.length === 0) {
        showMessage('Nenhuma movimentação para exportar', 'warning');
        return;
    }

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');

        doc.setFontSize(16);
        doc.text('Histórico de Movimentações', 14, 15);

        doc.setFontSize(10);
        const dataHoje = new Date().toLocaleDateString('pt-BR');
        doc.text(`Data: ${dataHoje}`, 14, 22);
        doc.text(`Total de Movimentações: ${historicoTransferenciasData.length}`, 14, 27);

        const dadosTabela = historicoTransferenciasData.slice().reverse().map(item => {
            let tipoTexto = 'TRANSFERÊNCIA';
            if (item.tipo === 'DELECAO') tipoTexto = 'DELEÇÃO';
            else if (item.tipo === 'RESTAURACAO') tipoTexto = 'RESTAURAÇÃO';

            return [
                item.id || '-',
                item.data_hora || '-',
                tipoTexto,
                item.origem || '-',
                item.destino_nome || item.destino || '-',
                (item.codigos || []).join(', '),
                item.desfeito ? 'Desfeito' : 'Ativo'
            ];
        });

        doc.autoTable({
            startY: 32,
            head: [['ID', 'Data', 'Tipo', 'Origem', 'Destino', 'Códigos', 'Status']],
            body: dadosTabela,
            styles: {
                fontSize: 7,
                cellPadding: 2,
                overflow: 'linebreak'
            },
            headStyles: {
                fillColor: [102, 126, 234],
                textColor: 255,
                fontStyle: 'bold'
            },
            columnStyles: {
                0: { cellWidth: 10 },
                1: { cellWidth: 30 },
                2: { cellWidth: 22 },
                3: { cellWidth: 35 },
                4: { cellWidth: 35 },
                5: { cellWidth: 110 },
                6: { cellWidth: 15, halign: 'center' }
            },
            margin: { top: 32, left: 14, right: 14 }
        });

        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.text(`Página ${i} de ${pageCount}`, doc.internal.pageSize.width - 30, doc.internal.pageSize.height - 10);
        }

        const dataArquivo = new Date().toISOString().split('T')[0];
        doc.save(`Historico_Movimentacoes_${dataArquivo}.pdf`);
        showMessage('Arquivo PDF exportado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        showMessage('Erro ao exportar para PDF: ' + error.message, 'error');
    }
}

/**
 * Limpa o histórico de transferências
 */
async function limparHistoricoTransferencias() {
    if (!confirm('Deseja realmente limpar todo o histórico de movimentações?\n\nEsta ação não pode ser desfeita.')) {
        return;
    }

    try {
        const response = await fetch('/limpar-historico-transferencias', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Erro ao limpar histórico');
        }

        showMessage('Histórico limpo com sucesso', 'success');
        await carregarHistoricoTransferencias();

    } catch (error) {
        console.error('Erro ao limpar histórico:', error);
        showMessage('Erro ao limpar histórico: ' + error.message, 'error');
    }
}


/**
 * Desfaz uma transferência específica pelo ID do histórico.
 * Reverte quantidades no destino e remove marcação de transferido na origem.
 */
async function desfazerTransferencia(idHistorico) {
    // Buscar registro no histórico do backend
    try {
        const resp = await fetch('/historico-transferencias');
        const hData = await resp.json();
        if (!hData.success) throw new Error('Erro ao buscar histórico');

        const registro = (hData.historico || []).find(h => h.id === idHistorico);
        if (!registro) { showMessage('Registro não encontrado', 'error'); return; }
        if (registro.desfeito) { showMessage('Esta operação já foi desfeita', 'error'); return; }

        const codigos = registro.codigos || [];
        if (!confirm(`Desfazer transferência de ${codigos.length} produto(s)?\n\nCódigos: ${codigos.join(', ')}\nOrigem: ${registro.origem}\nDestino: ${registro.destino_nome || registro.destino}`)) return;

        // Reverter em inventoryData
        codigos.forEach(cod => {
            const origemItem = inventoryData.find(i =>
                i.transferido_manualmente && i.transferencia_info && i.codigo === cod &&
                i.transferencia_info.historico_id === idHistorico
            ) || inventoryData.find(i =>
                i.transferido_manualmente && i.transferencia_info && i.codigo === cod &&
                !i.transferencia_info.historico_id
            );

            if (!origemItem) { delete itensTransferidos[cod]; return; }

            const codDestino = origemItem.transferencia_info.produto_destino;

            if (codDestino) {
                // === CASO 1: Transferência de Operações Especiais (tem produto_destino) ===
                const destinoItem = inventoryData.find(i => i.codigo === codDestino && !(i.categoria_especial));

                if (destinoItem) {
                    const qtd = origemItem.qtd_entrada_planilha || origemItem.entrada_com_nf || origemItem.qtd_entrada || 0;
                    const valor = origemItem.valor_total_entrada_sped || 0;

                    destinoItem.qtd_entrada_planilha = Math.max(0, (destinoItem.qtd_entrada_planilha || 0) - qtd);
                    destinoItem.valor_total_entrada_sped = Math.max(0, (destinoItem.valor_total_entrada_sped || 0) - valor);

                    if (destinoItem.transferencias_recebidas) {
                        const catOrigem = origemItem.categoria_especial || '';
                        destinoItem.transferencias_recebidas = destinoItem.transferencias_recebidas.filter(
                            t => !(t.codigo_origem === cod && t.categoria_origem === catOrigem)
                        );
                    }

                    recalcularProdutoAposTransferencia(destinoItem);
                }
            }

            // === CASO 2: Restaurar tipo_item e classificação ST originais ===
            if (origemItem.tipo_item_anterior !== undefined) {
                origemItem.tipo_item = origemItem.tipo_item_anterior;
                origemItem.tipo_item_origem = origemItem.tipo_item_origem_anterior || '';
                origemItem.divergencia_tipo_cfop = origemItem.divergencia_tipo_cfop_anterior || false;
                delete origemItem.tipo_item_anterior;
                delete origemItem.tipo_item_origem_anterior;
                delete origemItem.divergencia_tipo_cfop_anterior;
            }

            // Restaurar classificação ST original (transferências entre Não-ST / ST Puro / ST Misto)
            if (origemItem.classificacao_st_anterior !== undefined) {
                origemItem.classificacao_st = origemItem.classificacao_st_anterior;
                delete origemItem.classificacao_st_anterior;
            }

            // Desmarcar transferência
            delete origemItem.transferido_manualmente;
            delete origemItem.transferencia_info;

            // Restaurar status original
            if (origemItem.status_anterior !== undefined) {
                origemItem.status = origemItem.status_anterior;
                delete origemItem.status_anterior;
            } else {
                const tol = 0.01;
                if ((origemItem.entrada_sem_nf || 0) > tol) origemItem.status = 'ENTRADA_SEM_NF';
                else if ((origemItem.saida_sem_nf || 0) > tol) origemItem.status = 'SAIDA_SEM_NF';
                else origemItem.status = 'PRODUTOS_SEM_ALTERACAO';
            }

            delete itensTransferidos[cod];
        });

        // Marcar como desfeito no backend
        await fetch('/marcar-transferencia-desfeita', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: idHistorico })
        });

        // Atualizar UI
        applyCurrentFilter();
        updateStatistics();
        await carregarHistoricoTransferencias();
        showMessage(`Transferência #${idHistorico} desfeita com sucesso`, 'success');

    } catch (error) {
        console.error('Erro ao desfazer:', error);
        showMessage('Erro ao desfazer transferência: ' + error.message, 'error');
    }
}

// ==================== FUNCOES DE BACKUP ====================

/**
 * Abre o modal de gerenciamento de backups
 */
function openBackupModal() {
    console.log('openBackupModal chamada');
    try {
        const modal = document.getElementById('backup-modal');
        console.log('Modal encontrado:', modal);
        if (modal) {
            modal.style.display = 'flex';
            refreshBackupList();
        } else {
            alert('Modal de backup não encontrado!');
        }
    } catch (error) {
        console.error('Erro ao abrir modal:', error);
        alert('Erro ao abrir modal: ' + error.message);
    }
}

/**
 * Fecha o modal de gerenciamento de backups
 */
function closeBackupModal() {
    document.getElementById('backup-modal').style.display = 'none';
}

/**
 * Abre o modal de salvar backup
 */
function openSalvarBackupModal() {
    // Preencher informacoes do backup
    document.getElementById('backup-empresa-nome').textContent =
        dadosContribuinte.razao_social || dadosContribuinte.nome || '-';
    document.getElementById('backup-empresa-cnpj').textContent =
        formatarCNPJ(dadosContribuinte.cnpj) || '-';
    document.getElementById('backup-ano-ref').textContent =
        anoReferencia.value || '-';
    document.getElementById('backup-total-produtos').textContent =
        inventoryData.length || 0;

    // Limpar nome customizado
    document.getElementById('backup-nome-custom').value = '';

    document.getElementById('salvar-backup-modal').style.display = 'flex';
}

/**
 * Fecha o modal de salvar backup
 */
function closeSalvarBackupModal() {
    document.getElementById('salvar-backup-modal').style.display = 'none';
}

/**
 * Formata CNPJ para exibicao
 */
function formatarCNPJ(cnpj) {
    if (!cnpj) return '';
    const numeros = cnpj.replace(/\D/g, '');
    if (numeros.length !== 14) return cnpj;
    return numeros.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

/**
 * Atualiza a lista de backups disponíveis
 */
async function refreshBackupList() {
    const tbody = document.getElementById('backup-list-tbody');
    tbody.innerHTML = '<tr><td colspan="7" class="backup-empty">Carregando...</td></tr>';

    try {
        const response = await fetch('/backup/listar');
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Erro ao listar backups');
        }

        if (data.backups.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="backup-empty">Nenhum backup salvo</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        data.backups.forEach(backup => {
            const tr = document.createElement('tr');

            // Formatar data
            let dataFormatada = '-';
            if (backup.data_criacao) {
                const dt = new Date(backup.data_criacao);
                dataFormatada = dt.toLocaleString('pt-BR');
            }

            // Formatar tamanho
            const tamanhoKB = (backup.tamanho_bytes / 1024).toFixed(1);

            tr.innerHTML = `
                <td>${dataFormatada}</td>
                <td>${backup.razao_social || '-'}</td>
                <td>${formatarCNPJ(backup.cnpj) || '-'}</td>
                <td>${backup.ano_referencia || '-'}</td>
                <td>${backup.total_produtos || 0}</td>
                <td>${tamanhoKB} KB</td>
                <td class="backup-actions">
                    <button class="btn-backup-action btn-carregar" onclick="carregarBackup('${backup.nome_arquivo}')" title="Carregar este backup">
                        📂
                    </button>
                    <button class="btn-backup-action btn-download" onclick="downloadBackup('${backup.nome_arquivo}')" title="Baixar arquivo">
                        ⬇️
                    </button>
                    <button class="btn-backup-action btn-excluir" onclick="excluirBackup('${backup.nome_arquivo}')" title="Excluir backup">
                        🗑️
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

    } catch (error) {
        console.error('Erro ao listar backups:', error);
        tbody.innerHTML = `<tr><td colspan="7" class="backup-empty backup-error">Erro: ${error.message}</td></tr>`;
    }
}

/**
 * Carrega um backup salvo
 */
async function carregarBackup(nomeArquivo) {
    if (!confirm(`Deseja carregar o backup "${nomeArquivo}"?\n\nIsso substituirá os dados atuais.`)) {
        return;
    }

    // Mostrar loading com barra de progresso
    const loadingText = document.getElementById('loading-text');
    if (loadingText) loadingText.textContent = 'Carregando backup...';
    showLoading(true, true);

    try {
        const response = await fetch('/backup/carregar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome_arquivo: nomeArquivo })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Erro ao carregar backup');
        }

        const dados = result.dados;

        // LIMPAR TODAS as variáveis globais ANTES de restaurar (evita dados residuais)
        inventoryData = [];
        filteredData = [];
        movimentacaoData = [];
        entradaPlanilhaData = [];
        saidaPlanilhaData = [];
        saidaPlanilhaCount = 0;
        dadosContribuinte = {};
        deletedItems = [];
        selectedItems.clear();
        currentModalData = null;
        similarityGroups = [];
        produtosComSimilaridade.clear();
        analiseNotasNaoEscrituradas = null;
        chavesNaoEscrituradas = [];
        analiseDivergenciasTributarias = null;
        divergenciasFiltradas = [];
        produtoDivergenciaAtual = null;
        window.dadosRecalculo = null;
        window.analiseOperacoesInternas = null;
        window.movimentacoesNaoComerciais = [];

        // Resetar estado de navegação
        currentMainCategory = 'mercadorias';
        currentInventoryTab = 'nao-st';
        currentTipoItem = '07';
        currentSubImpDev = 'importacao';

        // Restaurar dados globais do backup
        inventoryData = dados.inventario || [];
        movimentacaoData = dados.movimentacao || [];
        entradaPlanilhaData = dados.entrada_planilha || [];
        saidaPlanilhaData = dados.saida_planilha || [];
        saidaPlanilhaCount = saidaPlanilhaData.length;
        dadosContribuinte = dados.dados_contribuinte || {};
        analiseNotasNaoEscrituradas = dados.analise_notas_nao_escrituradas || null;
        chavesNaoEscrituradas = dados.chaves_nao_escrituradas || [];

        // Restaurar dados de recálculo
        if (dados.dados_recalculo) {
            window.dadosRecalculo = dados.dados_recalculo;
        }

        // Restaurar análise de operações internas
        if (dados.analise_operacoes_internas) {
            window.analiseOperacoesInternas = dados.analise_operacoes_internas;
        }

        // Restaurar movimentações não comerciais
        if (dados.movimentacoes_nao_comerciais) {
            window.movimentacoesNaoComerciais = dados.movimentacoes_nao_comerciais;
        }

        // Restaurar ano de referência
        if (dados.ano_referencia) {
            anoReferencia.value = dados.ano_referencia;
        }

        // Fechar modal de backup
        closeBackupModal();

        // Atualizar texto do loading
        const loadingText = document.getElementById('loading-text');
        if (loadingText) loadingText.textContent = 'Restaurando dados...';

        // Atualizar interface
        updateResultsView();
        showResultsSection();

        // Exibir botão de recalcular preços (disponível apenas após carregar backup)
        const recalcBtn = document.getElementById('recalcular-precos-btn');
        if (recalcBtn) recalcBtn.style.display = 'flex';

        // Ocultar loading
        showLoading(false);

        // Habilitar botão de salvar backup
        const salvarBackupBtn = document.getElementById('salvar-backup-btn');
        if (salvarBackupBtn) {
            salvarBackupBtn.disabled = false;
            salvarBackupBtn.title = 'Salvar estado atual para continuar depois';
        }

        // Mensagem de sucesso destacada
        const empresa = dadosContribuinte.razao_social || dadosContribuinte.nome || 'Empresa';
        alert(`✅ BACKUP RESTAURADO COM SUCESSO!\n\nEmpresa: ${empresa}\nAno: ${dados.ano_referencia || '-'}\nProdutos: ${inventoryData.length}\n\nOs dados foram carregados e estão prontos para análise.`);

    } catch (error) {
        showLoading(false);
        console.error('Erro ao carregar backup:', error);
        showMessage('Erro ao carregar backup: ' + error.message, 'error');
        alert(`❌ ERRO AO CARREGAR BACKUP\n\n${error.message}`);
    }
}

/**
 * Recalcula os campos de preço do inventário carregado na sessão
 * usando as regras atuais (V, C, E, I), sem reprocessar o SPED.
 */
async function recalcularPrecos() {
    if (!confirm(
        'Isso irá recalcular o Preço Unitário, Regra de Preço e os Valores monetários\n' +
        '(Valor Saídas/Entradas sem NF e Valor ICMS) de todos os produtos,\n' +
        'aplicando as regras atuais (V, C, E, I).\n\n' +
        'Os saldos do inventário (quantidades) não serão alterados.\n\n' +
        'Deseja continuar?'
    )) return;

    showLoading(true);
    const loadingText = document.getElementById('loading-text');
    if (loadingText) loadingText.textContent = 'Recalculando regras de preço...';

    try {
        const response = await fetch('/recalcular-precos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // Envia o inventoryData atual do frontend (preserva classificacao_st e edições manuais)
            body: JSON.stringify({ inventario: inventoryData })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // Atualiza APENAS os campos de preço em cada produto, sem substituir inventoryData
            // Só aplica se o servidor encontrou uma regra válida (preco > 0),
            // preservando preços existentes para produtos sem dados de origem
            const precos = data.precos_por_codigo || {};
            let semDados = 0;
            inventoryData.forEach(produto => {
                const novosPrecos = precos[produto.codigo];
                if (novosPrecos) {
                    if (novosPrecos.preco_unitario > 0 || novosPrecos.regra_preco) {
                        Object.assign(produto, novosPrecos);
                    } else {
                        semDados++;
                    }
                }
            });

            applyCurrentFilter();
            updateStatistics();
            let msg = data.message;
            if (semDados > 0) {
                msg += ` (${semDados} produto(s) sem dados de origem mantiveram o preço anterior)`;
            }
            showMessage(msg, 'success');

            // Ocultar botão após recalcular (evita duplo clique acidental)
            const recalcBtn = document.getElementById('recalcular-precos-btn');
            if (recalcBtn) recalcBtn.style.display = 'none';
        } else {
            showMessage(data.error || 'Erro ao recalcular preços', 'error');
        }
    } catch (error) {
        showMessage('Erro ao recalcular preços: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

/**
 * Executa o salvamento do backup
 */
async function executarSalvarBackup() {
    const nomeCustom = document.getElementById('backup-nome-custom').value.trim();
    const fazerDownload = document.getElementById('backup-download').checked;

    // Preparar dados para backup — dados pesados (inventario, movimentacao, entrada/saida planilha,
    // dados_recalculo) são lidos pelo servidor a partir da sessão, evitando erro 413.
    const dadosBackup = {
        dados_contribuinte: dadosContribuinte,
        ano_referencia: anoReferencia.value,
        movimentacoes_nao_comerciais: window.movimentacoesNaoComerciais || [],
        analise_notas_nao_escrituradas: analiseNotasNaoEscrituradas,
        analise_operacoes_internas: window.analiseOperacoesInternas || null,
        chaves_nao_escrituradas: chavesNaoEscrituradas
    };

    if (nomeCustom) {
        dadosBackup.nome_backup = nomeCustom;
    }

    closeSalvarBackupModal();

    // Mostrar loading com barra de progresso
    const loadingText = document.getElementById('loading-text');
    if (loadingText) loadingText.textContent = 'Salvando backup...';
    showLoading(true, true);

    try {
        const response = await fetch('/backup/salvar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dadosBackup)
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Erro ao salvar backup');
        }

        // Ocultar loading
        showLoading(false);

        // Fazer download se solicitado
        if (fazerDownload) {
            await downloadBackupFile(result.nome_arquivo);
        }

        // Mensagem de sucesso destacada
        const empresa = dadosContribuinte.razao_social || dadosContribuinte.nome || 'Empresa';
        alert(`✅ BACKUP SALVO COM SUCESSO!\n\nEmpresa: ${empresa}\nArquivo: ${result.nome_arquivo}\nProdutos: ${inventoryData.length}\n\n${fazerDownload ? 'Uma cópia foi baixada para seu computador.' : 'O backup foi salvo na pasta do sistema.'}`);

    } catch (error) {
        showLoading(false);
        console.error('Erro ao salvar backup:', error);
        showMessage('Erro ao salvar backup: ' + error.message, 'error');
        alert(`❌ ERRO AO SALVAR BACKUP\n\n${error.message}`);
    }
}

/**
 * Faz download de um arquivo de backup (versão para lista de backups)
 */
function downloadBackup(nomeArquivo) {
    downloadBackupFile(nomeArquivo);
}

/**
 * Faz download de um arquivo de backup usando fetch + blob
 */
async function downloadBackupFile(nomeArquivo) {
    try {
        const response = await fetch(`/backup/download/${encodeURIComponent(nomeArquivo)}`);

        if (!response.ok) {
            throw new Error('Erro ao baixar arquivo');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        // Criar link temporário e clicar nele
        const link = document.createElement('a');
        link.href = url;
        link.download = nomeArquivo.endsWith('.json') ? nomeArquivo : `${nomeArquivo}.json`;
        document.body.appendChild(link);
        link.click();

        // Limpar
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        return true;
    } catch (error) {
        console.error('Erro ao fazer download:', error);
        showMessage('Erro ao baixar arquivo de backup', 'error');
        return false;
    }
}

/**
 * Exclui um backup
 */
async function excluirBackup(nomeArquivo) {
    if (!confirm(`Deseja excluir o backup "${nomeArquivo}"?\n\nEsta ação não pode ser desfeita.`)) {
        return;
    }

    try {
        const response = await fetch('/backup/excluir', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome_arquivo: nomeArquivo })
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Erro ao excluir backup');
        }

        showMessage('Backup excluído com sucesso', 'success');
        refreshBackupList();

    } catch (error) {
        console.error('Erro ao excluir backup:', error);
        showMessage('Erro ao excluir backup: ' + error.message, 'error');
    }
}

/**
 * Manipula a seleção de arquivo de backup para upload
 */
function handleBackupFileSelect(event) {
    const file = event.target.files[0];
    const fileNameSpan = document.getElementById('backup-file-name');
    const uploadBtn = document.getElementById('upload-backup-btn');

    if (file) {
        fileNameSpan.textContent = file.name;
        uploadBtn.style.display = 'inline-flex';
    } else {
        fileNameSpan.textContent = 'Nenhum arquivo selecionado';
        uploadBtn.style.display = 'none';
    }
}

/**
 * Faz upload de um arquivo de backup externo
 */
async function uploadBackupFile() {
    const fileInput = document.getElementById('backup-file-input');
    const file = fileInput.files[0];

    if (!file) {
        showMessage('Selecione um arquivo de backup', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('backup_file', file);

    const loadingText = document.getElementById('loading-text');
    if (loadingText) loadingText.textContent = 'Importando backup...';
    showLoading(true, true);

    try {
        const response = await fetch('/backup/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || 'Erro ao importar backup');
        }

        showLoading(false);
        showMessage(result.message, 'success');

        // Limpar input
        fileInput.value = '';
        document.getElementById('backup-file-name').textContent = 'Nenhum arquivo selecionado';
        document.getElementById('upload-backup-btn').style.display = 'none';

        // Atualizar lista
        refreshBackupList();

    } catch (error) {
        showLoading(false);
        console.error('Erro ao importar backup:', error);
        showMessage('Erro ao importar backup: ' + error.message, 'error');
    }
}

/**
 * Atualiza a visualização dos resultados (após carregar backup)
 */
function updateResultsView() {
    // Atualizar dados do contribuinte
    if (dadosContribuinte.razao_social || dadosContribuinte.nome) {
        document.getElementById('contribuinte-info').style.display = 'block';
        document.getElementById('contribuinte-razao-social').textContent =
            dadosContribuinte.razao_social || dadosContribuinte.nome || '-';
        document.getElementById('contribuinte-cnpj').textContent =
            formatarCNPJ(dadosContribuinte.cnpj) || '-';
        document.getElementById('contribuinte-ie').textContent =
            dadosContribuinte.inscricao_estadual || dadosContribuinte.ie || '-';
    }

    // Habilitar botão Salvar Backup
    const salvarBackupBtn = document.getElementById('salvar-backup-btn');
    if (salvarBackupBtn) {
        salvarBackupBtn.disabled = false;
        salvarBackupBtn.title = 'Salvar estado atual para continuar depois';
    }

    // Aplicar filtro da aba atual e atualizar tabela
    applyCurrentFilter();
    updateStatistics();

    // Mostrar botões de análise se houver dados
    const notasBtn = document.getElementById('notas-nao-escrituradas-btn');
    if (notasBtn) {
        // Verificar se há dados válidos de análise de notas
        if (analiseNotasNaoEscrituradas &&
            (analiseNotasNaoEscrituradas.produtos_removidos?.length > 0 ||
             analiseNotasNaoEscrituradas.notas_invalidas?.length > 0 ||
             analiseNotasNaoEscrituradas.ausentes_entrada?.length > 0 ||
             analiseNotasNaoEscrituradas.ausentes_saida?.length > 0 ||
             chavesNaoEscrituradas?.length > 0)) {
            notasBtn.style.display = 'inline-flex';
        } else {
            notasBtn.style.display = 'none';
        }
    }

    // Mostrar botão de operações internas se houver dados
    const opInternasBtn = document.getElementById('operacoes-internas-btn');
    if (opInternasBtn && (window.analiseOperacoesInternas || analiseOperacoesInternas)) {
        // Sincronizar variáveis
        if (window.analiseOperacoesInternas && !analiseOperacoesInternas) {
            analiseOperacoesInternas = window.analiseOperacoesInternas;
            operacoesInternasData = window.analiseOperacoesInternas.operacoes || [];
        }
        opInternasBtn.style.display = 'inline-flex';
    }

    // Mostrar botão de histórico de transferências (sempre visível após processar)
    const historicoBtn = document.getElementById('historico-transferencias-btn');
    if (historicoBtn) {
        historicoBtn.style.display = 'inline-flex';
    }

    // Mostrar seção de análises avançadas
    document.getElementById('quick-analysis-section').style.display = 'block';
    document.getElementById('divergencias-tributarias-btn').style.display = 'inline-flex';
    const reprocessBtn = document.getElementById('reprocessar-movimentacao-btn');
    if (reprocessBtn) reprocessBtn.style.display = 'inline-flex';
}

/**
 * Mostra a seção de resultados (após carregar backup)
 */
function showResultsSection() {
    document.querySelector('.upload-section').style.display = 'none';
    document.querySelector('.process-section').style.display = 'none';
    document.querySelector('.results-section').style.display = 'block';
    document.getElementById('new-analysis-btn').style.display = 'inline-block';
    document.getElementById('main-category-tabs').style.display = 'flex';
    document.getElementById('inventory-tabs-st').style.display = 'flex';
    document.getElementById('st-summary').style.display = 'block';
    // Exibir botão de reprocessar também ao carregar backup
    const reprocessBtn = document.getElementById('reprocessar-movimentacao-btn');
    if (reprocessBtn) reprocessBtn.style.display = 'inline-flex';
}

// ==================== REPROCESSAR MOVIMENTAÇÃO ====================

async function reprocessarMovimentacao() {
    const confirmMsg =
        'Isso irá re-parsear o arquivo SPED e a planilha de saída usando o código atualizado.\n\n' +
        '✅ O inventário e todas as edições manuais serão PRESERVADOS.\n' +
        '🔄 Apenas a movimentação (Bloco C) e a planilha de saída serão atualizadas.\n\n' +
        'Deseja continuar?';

    if (!confirm(confirmMsg)) return;

    showLoading(true);

    try {
        const response = await fetch('/reprocessar-movimentacao', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });

        const data = await response.json();

        if (data.success) {
            const detalhes = [];
            detalhes.push(`${data.total_movimentacoes} registros SPED re-processados`);
            if (data.saida_reprocessada) detalhes.push('planilha de saída atualizada');
            if (data.entrada_reprocessada) detalhes.push('planilha de entrada atualizada');
            showMessage(
                `✅ Reprocessamento concluído! ${detalhes.join(', ')}. Inventário preservado.`,
                'success'
            );
        } else {
            showMessage('Erro ao reprocessar: ' + (data.error || 'Erro desconhecido'), 'error');
        }
    } catch (error) {
        showMessage('Erro ao reprocessar: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ==================== GARANTIR FUNÇÕES NO ESCOPO GLOBAL ====================
// Expor funções de backup no objeto window para garantir acesso via onclick
window.openBackupModal = openBackupModal;
window.openSalvarBackupModal = openSalvarBackupModal;
window.closeBackupModal = closeBackupModal;
window.closeSalvarBackupModal = closeSalvarBackupModal;
window.refreshBackupList = refreshBackupList;
window.carregarBackup = carregarBackup;
window.excluirBackup = excluirBackup;
window.executarSalvarBackup = executarSalvarBackup;
window.downloadBackupFile = downloadBackupFile;
window.uploadBackupFile = uploadBackupFile;
window.handleBackupFileSelect = handleBackupFileSelect;

// Log para confirmar que as funções foram expostas
console.log('Funções de backup expostas no window:', {
    openBackupModal: typeof window.openBackupModal,
    openSalvarBackupModal: typeof window.openSalvarBackupModal
});
