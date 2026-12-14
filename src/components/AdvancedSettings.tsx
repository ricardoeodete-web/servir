import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../store/AppStore';
import { cx } from '../lib/utils';
import { qrToDataUrl } from '../lib/qr';
import { Avatar, Badge, Toggle } from './ui';
import { Icon } from './Icons';
import { ScaleHealth } from './ScaleHealth';

type Key =
  | 'validacao' | 'triagem' | 'fundo' | 'logo' | 'areas' | 'formulario'
  | 'etiqueta' | 'saude' | 'admins' | 'qr' | 'acesso' | 'umaPorDia' | 'idioma' | 'pais' | 'fuso';

function Accordion({
  id, open, onToggle, title, text, children,
}: {
  id: Key;
  open: Key | null;
  onToggle: (k: Key) => void;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  const isOpen = open === id;
  return (
    <section className={cx('accordion', isOpen && 'is-open')}>
      <button type="button" className="accordion-head" aria-expanded={isOpen} onClick={() => onToggle(id)}>
        <span><strong>{title}</strong><small>{text}</small></span>
        <Icon name="chevronDown" size={20} />
      </button>
      {isOpen && <div className="accordion-body">{children}</div>}
    </section>
  );
}

/** Reduz a imagem escolhida ao tamanho exato pedido (recorte central). */
function fitImage(file: File, w: number, h: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        const scale = Math.max(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ImageUpload({
  value, w, h, onChange, onClear, label,
}: {
  value?: string;
  w: number;
  h: number;
  label: string;
  onChange: (dataUrl: string) => void;
  onClear: () => void;
}) {
  const { toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Escolha um arquivo de imagem (PNG ou JPG).', 'error');
      return;
    }
    try {
      onChange(await fitImage(file, w, h));
      toast(`${label} atualizado.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Falha ao processar a imagem.', 'error');
    }
  };
  return (
    <div className="upload-row">
      <div className="upload-preview" style={{ width: Math.min(w, 140), aspectRatio: `${w} / ${h}` }}>
        {value ? <img src={value} alt={`Prévia: ${label}`} /> : <Icon name="image" size={26} />}
      </div>
      <div className="upload-actions">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          id={`upload-${label}`}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn btn-soft btn-sm" onClick={() => input.current?.click()}>
          <Icon name="upload" size={15} /> {value ? 'Trocar imagem' : 'Enviar imagem'}
        </button>
        {value && (
          <button type="button" className="btn btn-ghost btn-sm danger" onClick={onClear}>
            <Icon name="trash" size={15} /> Remover
          </button>
        )}
        <small className="muted-text">Tamanho final {w} × {h} px. A imagem é recortada ao centro.</small>
      </div>
    </div>
  );
}

export function AdvancedSettings({ canEdit }: { canEdit: boolean }) {
  const { state, updateSettings, toast } = useApp();
  const s = state.settings;
  const [open, setOpen] = useState<Key | null>(null);
  const toggle = (k: Key) => setOpen((cur) => (cur === k ? null : k));

  const apply = (patch: Parameters<typeof updateSettings>[0]) => {
    if (!canEdit) {
      toast('Somente o administrador Master altera as configurações.', 'info');
      return;
    }
    updateSettings(patch);
  };

  const slug = (state.settings.orgName || 'igreja')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const qrText = `servir:checkin:${slug}`;
  const qr = useMemo(() => {
    try {
      return qrToDataUrl(qrText, 8, 3);
    } catch {
      return '';
    }
  }, [qrText]);

  const admins = state.volunteers.filter((v) => s.adminIds.includes(v.id));
  const candidates = state.volunteers.filter((v) => v.active && !s.adminIds.includes(v.id));
  const [pickAdmin, setPickAdmin] = useState('');

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(qrText);
      toast('Código copiado.');
    } catch {
      toast('Não foi possível copiar. Selecione o código e copie manualmente.', 'info');
    }
  };

  const downloadQr = () => {
    const a = document.createElement('a');
    a.href = qrToDataUrl(qrText, 12, 4);
    a.download = `servir-qrcode-checkin-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('QR Code gerado. Se o download não iniciar, tire um print da imagem.', 'info');
  };

  return (
    <div className="accordion-list">
      <Accordion id="acesso" open={open} onToggle={toggle} title="Liberar acesso ao cronograma/repertório" text="O voluntário poderá criar e editar todos os cronogramas/setlists, gerenciar o repertório e configurar a paleta de cores.">
        <Toggle checked={s.volunteerScheduleAccess} onChange={(v) => apply({ volunteerScheduleAccess: v })} label="Voluntários editam cronogramas e setlists" description={s.volunteerScheduleAccess ? 'Qualquer voluntário escalado pode ajustar o setlist e o cronograma do evento.' : 'Só a liderança edita setlists e cronogramas.'} />
      </Accordion>

      <Accordion id="umaPorDia" open={open} onToggle={toggle} title="Escala automática" text="Habilite ao voluntário apenas uma escala por dia">
        <Toggle checked={s.maxOneEventPerDay} onChange={(v) => apply({ maxOneEventPerDay: v })} label="Apenas uma escala por dia" description="A escala automática não coloca a mesma pessoa em dois eventos no mesmo dia." />
      </Accordion>

      <Accordion id="validacao" open={open} onToggle={toggle} title="Validação de funções" text="Habilite para ter controle sobre as funções dos voluntários (o voluntário não será considerado na escala antes da função ser validada)">
        <Toggle checked={s.roleValidation} onChange={(v) => apply({ roleValidation: v })} label="Exigir validação de funções" description={s.roleValidation ? 'Só voluntários validados entram na escala automática e como substitutos.' : 'Qualquer voluntário ativo com a função pode ser escalado.'} />
      </Accordion>

      <Accordion id="triagem" open={open} onToggle={toggle} title="Triagem" text="Habilite ou desabilite">
        <Toggle checked={s.triage} onChange={(v) => apply({ triage: v })} label="Usar etapa de triagem" description={s.triage ? 'Novos voluntários começam "Em triagem" até a liderança conversar com eles.' : 'Novos voluntários começam direto em "A validar".'} />
      </Accordion>

      <Accordion id="fundo" open={open} onToggle={toggle} title="Upload do plano de fundo" text="Faça o upload do fundo do cronograma (tamanho 300px x 560px)">
        <ImageUpload label="Plano de fundo" w={300} h={560} value={s.backgroundUrl} onChange={(v) => apply({ backgroundUrl: v })} onClear={() => apply({ backgroundUrl: undefined })} />
      </Accordion>

      <Accordion id="logo" open={open} onToggle={toggle} title="Upload do logo" text="Faça o upload do logo da instituição (tamanho 256px x 256px)">
        <ImageUpload label="Logo" w={256} h={256} value={s.logoUrl} onChange={(v) => apply({ logoUrl: v })} onClear={() => apply({ logoUrl: undefined })} />
      </Accordion>

      <Accordion id="areas" open={open} onToggle={toggle} title="Divisão do Departamento por Áreas" text="Habilite para que as funções dentro do departamento sejam divididas em áreas">
        <Toggle checked={s.areasEnabled} onChange={(v) => apply({ areasEnabled: v })} label="Dividir departamentos em áreas" description="Depois de ligar, defina a área de cada função em Organização > Departamentos e funções." />
      </Accordion>

      <Accordion id="formulario" open={open} onToggle={toggle} title="Seleção da função no formulário" text="Habilite para que os voluntários selecionem as funções ao preencher o formulário de cadastro (caso a opção esteja desabilitada, o voluntário irá selecionar apenas o departamento)">
        <Toggle checked={s.formRoleSelection} onChange={(v) => apply({ formRoleSelection: v })} label="Voluntário escolhe a função no cadastro" description={s.formRoleSelection ? 'O formulário mostra departamento e funções.' : 'O formulário mostra só o departamento; a liderança define a função depois.'} />
        <div className="form-preview" aria-label="Prévia do formulário">
          <span className="toolbar-label">Prévia do formulário</span>
          <div className="form-preview-field"><small>Departamento</small><span>Louvor</span></div>
          {s.formRoleSelection && <div className="form-preview-field"><small>Funções</small><span>Vocal, Violão</span></div>}
        </div>
      </Accordion>

      <Accordion id="etiqueta" open={open} onToggle={toggle} title="Impressão de etiqueta" text="Essa opção exige configurações extras. Para isso, entre em contato com o suporte.">
        <div className="inline-alert info">
          <Icon name="printer" size={16} />
          <span>A impressão de etiquetas depende de uma impressora térmica conectada. Esta versão do Servir ainda não envia para impressoras; deixe para a fase de implantação na igreja.</span>
        </div>
      </Accordion>

      <Accordion id="saude" open={open} onToggle={toggle} title="Saúde da escala" text="Acompanhe o equilíbrio de dias escalados por voluntário">
        <ScaleHealth />
      </Accordion>

      <Accordion id="admins" open={open} onToggle={toggle} title="Administradores Gerais" text="Adicione administradores ao sistema">
        <ul className="admin-list">
          <li>
            <Avatar name={state.user?.name ?? 'Master'} size={30} />
            <span><strong>{state.user?.name}</strong><small>{state.user?.email}</small></span>
            <Badge tone="brand">Master</Badge>
          </li>
          {admins.map((a) => (
            <li key={a.id}>
              <Avatar name={a.name} size={30} />
              <span><strong>{a.name}</strong><small>{a.email}</small></span>
              {canEdit && (
                <button type="button" className="btn btn-ghost btn-xs danger" onClick={() => apply({ adminIds: s.adminIds.filter((x) => x !== a.id) })}>
                  Remover
                </button>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="role-add">
            <select className="input" value={pickAdmin} aria-label="Escolher voluntário" onChange={(e) => setPickAdmin(e.target.value)}>
              <option value="">Escolher voluntário…</option>
              {candidates.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!pickAdmin}
              onClick={() => {
                apply({ adminIds: [...s.adminIds, pickAdmin] });
                setPickAdmin('');
              }}
            >
              <Icon name="plus" size={16} /> Adicionar
            </button>
          </div>
        )}
      </Accordion>

      <Accordion id="idioma" open={open} onToggle={toggle} title="Idioma da instituição" text="Informe o idioma das notificações">
        <select className="input" aria-label="Idioma da instituição" disabled={!canEdit} value={s.language} onChange={(e) => apply({ language: e.target.value as typeof s.language })}>
          <option value="pt-BR">Português (Brasil)</option>
          <option value="en">English</option>
          <option value="es">Español</option>
        </select>
      </Accordion>

      <Accordion id="pais" open={open} onToggle={toggle} title="País da instituição" text="Informe o país da sua instituição">
        <select className="input" aria-label="País da instituição" disabled={!canEdit} value={s.country} onChange={(e) => apply({ country: e.target.value })}>
          {[['BR', 'Brasil'], ['PT', 'Portugal'], ['US', 'Estados Unidos'], ['AR', 'Argentina'], ['PY', 'Paraguai'], ['UY', 'Uruguai'], ['CL', 'Chile'], ['AO', 'Angola'], ['MZ', 'Moçambique'], ['ES', 'Espanha']].map(([code, name]) => (
            <option key={code} value={code}>{name}</option>
          ))}
        </select>
      </Accordion>

      <Accordion id="fuso" open={open} onToggle={toggle} title="Fuso horário da instituição" text="Informe o fuso horário">
        <select className="input" aria-label="Fuso horário da instituição" disabled={!canEdit} value={s.timezone} onChange={(e) => apply({ timezone: e.target.value })}>
          {['America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco', 'America/Noronha', 'America/Argentina/Buenos_Aires', 'America/New_York', 'Europe/Lisbon', 'Europe/Madrid', 'Africa/Luanda'].map((tz) => (
            <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
          ))}
        </select>
      </Accordion>

      <Accordion id="qr" open={open} onToggle={toggle} title="QR Code para Check-in e Check-out" text="Faça o download e imprima para os voluntários realizarem o check-in e check-out (caso a opção esteja desabilitada não será necessário o QR code)">
        <Toggle checked={s.qrCheckin} onChange={(v) => apply({ qrCheckin: v })} label="Usar QR Code no check-in e check-out" />
        {s.qrCheckin && (
          <div className="qr-box">
            {qr ? <img src={qr} alt="QR Code de check-in" width={176} height={176} /> : <span className="muted-text">Não foi possível gerar o QR.</span>}
            <div className="qr-copy">
              <strong>Código do check-in</strong>
              <code>{qrText}</code>
              <div className="qr-actions">
                <button type="button" className="btn btn-soft btn-sm" onClick={copyCode}><Icon name="copy" size={15} /> Copiar código</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={downloadQr}><Icon name="download" size={15} /> Baixar PNG</button>
              </div>
            </div>
          </div>
        )}
      </Accordion>
    </div>
  );
}
