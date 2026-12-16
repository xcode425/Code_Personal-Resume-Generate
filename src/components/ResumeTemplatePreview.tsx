import React, { useLayoutEffect, useRef, useState } from 'react';
import { LiveResumeDraft } from '../types/app';

interface ResumeTemplatePreviewProps {
  resume: LiveResumeDraft;
  templateStyle?: string;
  onEditField?: (path: string, value: string) => void;
}

interface EditableTextProps {
  value?: string;
  label: string;
  path: string;
  onEditField?: (path: string, value: string) => void;
  multiline?: boolean;
  className?: string;
  placeholder?: string;
}

const EditableText: React.FC<EditableTextProps> = ({
  value = '', label, path, onEditField, multiline = false, className = '', placeholder,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useLayoutEffect(() => {
    if (!editing) setDraft(value);
  }, [editing, value]);

  if (!onEditField) return <span className={className}>{value}</span>;
  if (!editing) {
    return (
      <button
        type="button"
        className={`resume-editable-field ${className}`}
        aria-label={`编辑${label}`}
        title={`点击编辑${label}`}
        onClick={() => { setDraft(value); setEditing(true); }}
      >
        {value || <span className="resume-editable-placeholder">{placeholder || `添加${label}`}</span>}
        <span className="resume-edit-field-icon material-symbols-outlined" aria-hidden="true">edit</span>
      </button>
    );
  }

  const commit = () => {
    if (draft !== value) onEditField(path, draft);
    setEditing(false);
  };
  const cancel = () => { setDraft(value); setEditing(false); };
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); cancel(); }
    if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      commit();
    }
  };

  return (
    <span className="resume-inline-editor">
      {multiline ? (
        <textarea autoFocus aria-label={`${label}编辑框`} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} />
      ) : (
        <input autoFocus aria-label={`${label}编辑框`} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} />
      )}
      <button type="button" onClick={commit} aria-label={`保存${label}`} title="保存">✓</button>
      <button type="button" onClick={cancel} aria-label={`取消编辑${label}`} title="取消">×</button>
    </span>
  );
};

function splitSkills(value: string): string[] {
  return value.split(/[·•\n；;、]+/).map((skill) => skill.trim()).filter(Boolean);
}

export const ResumeTemplatePreview: React.FC<ResumeTemplatePreviewProps> = ({ resume, templateStyle = '一页极简版', onEditField }) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [overflowNoticeOffset, setOverflowNoticeOffset] = useState(0);
  const skills = splitSkills(resume.skills || '');
  const contacts = (resume.contactFields || []).filter((field) => field.value.trim());
  const targetRole = (resume.targetRole || '').replace(/^(求职意向|求职方向)\s*[:：]\s*/, '');

  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const measure = () => {
      const overflow = Math.max(0, element.scrollHeight - element.clientHeight - 2);
      const page = element.parentElement;
      const bottomInset = page
        ? Math.max(0, page.getBoundingClientRect().bottom - element.getBoundingClientRect().bottom)
        : 0;
      setIsOverflowing(overflow > 0);
      setOverflowNoticeOffset(Math.max(0, overflow - bottomInset));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    Array.from(element.querySelectorAll('img')).forEach((image) => observer.observe(image));
    return () => observer.disconnect();
  }, [resume]);

  return (
    <div className="resume-template-preview w-full">
      <article
        id="printable-resume-sheet"
        className="resume-template-page"
        data-template-style={templateStyle}
        aria-label="A4 简历模板预览"
      >
        <div className="resume-template-content" ref={contentRef}>
          <header className="resume-template-header">
            <div className="resume-template-header-main">
              <h1 className="resume-template-name"><EditableText value={resume.name} label="姓名" path="name" onEditField={onEditField} /></h1>
              {(targetRole || onEditField) && <p className="resume-template-target">求职方向：<EditableText value={targetRole} label="求职方向" path="targetRole" onEditField={onEditField} /></p>}
              {contacts.length > 0 ? (
                <ul className="resume-template-contacts">
                  {contacts.map((contact) => (
                    <li key={contact.id}><span>{contact.label}：</span><EditableText value={contact.value} label={contact.label} path={`contactFields.${contact.id}.value`} onEditField={onEditField} /></li>
                  ))}
                </ul>
              ) : resume.headerMeta && (
                <p className="resume-template-contacts-fallback"><EditableText value={resume.headerMeta} label="联系方式" path="headerMeta" onEditField={onEditField} multiline /></p>
              )}
            </div>
            <div className="resume-template-photo-frame" aria-label={resume.avatarUrl ? '简历照片' : '照片占位'}>
              {resume.avatarUrl ? (
                <img className="resume-template-photo" src={resume.avatarUrl} alt="简历照片" />
              ) : null}
            </div>
          </header>

          <main className="resume-template-main">
          {resume.education.length > 0 && (
            <section className="resume-template-section">
              <h2 className="resume-template-section-title">教育背景</h2>
              <div className="resume-template-education-list">
                {resume.education.map((education, index) => (
                  <div className="resume-template-education-row" key={education.sourceId || index}>
                    <span className="resume-template-education-school"><EditableText value={education.school} label="学校名称" path={`education.${education.sourceId || index}.school`} onEditField={onEditField} /></span>
                    <span className="resume-template-education-degree"><EditableText value={education.degree} label="学历与专业" path={`education.${education.sourceId || index}.degree`} onEditField={onEditField} /></span>
                    <span className="resume-template-period"><EditableText value={education.period} label="教育时间" path={`education.${education.sourceId || index}.period`} onEditField={onEditField} /></span>
                    {(education.detail || onEditField) && <p className="resume-template-education-detail"><EditableText value={education.detail} label="教育补充内容" path={`education.${education.sourceId || index}.detail`} onEditField={onEditField} multiline /></p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {resume.experiences.length > 0 && (
            <section className="resume-template-section">
              <h2 className="resume-template-section-title">实习与工作经历</h2>
              <div className="resume-template-project-list">
                {resume.experiences.map((experience, index) => {
                  const experienceId = experience.id || experience.sourceId || String(index);
                  return <article className="resume-template-project" key={`experience-${experienceId}`}>
                    <div className="resume-template-project-heading">
                      <h3><EditableText value={experience.title} label="工作经历标题" path={`experiences.${experienceId}.title`} onEditField={onEditField} /></h3>
                      <span className="resume-template-period"><EditableText value={experience.period} label="工作经历时间" path={`experiences.${experienceId}.period`} onEditField={onEditField} /></span>
                    </div>
                    <p className="resume-template-project-overview"><EditableText value={experience.desc} label="工作经历描述" path={`experiences.${experienceId}.desc`} onEditField={onEditField} multiline /></p>
                  </article>;
                })}
              </div>
            </section>
          )}

          {resume.projects.length > 0 && (
            <section className="resume-template-section">
              <h2 className="resume-template-section-title">项目经历</h2>
              <div className="resume-template-project-list">
                {resume.projects.map((project, index) => {
                  const projectId = project.id || project.sourceId || String(index);
                  return <article className="resume-template-project" key={`project-${projectId}`}>
                    <div className="resume-template-project-heading">
                      <h3><EditableText value={project.title} label="项目标题" path={`projects.${projectId}.title`} onEditField={onEditField} /></h3>
                      <span className="resume-template-period"><EditableText value={project.period} label="项目时间" path={`projects.${projectId}.period`} onEditField={onEditField} /></span>
                    </div>
                    {(project.desc || onEditField) && <p className="resume-template-project-overview"><EditableText value={project.desc} label="项目描述" path={`projects.${projectId}.desc`} onEditField={onEditField} multiline /></p>}
                    {project.tags && project.tags.length > 0 && (
                      <ul className="resume-template-keywords">
                        {project.tags.map((tag, tagIndex) => <li key={`${tag}-${tagIndex}`}><EditableText value={tag} label="项目关键词" path={`projects.${projectId}.tags.${tagIndex}`} onEditField={onEditField} /></li>)}
                      </ul>
                    )}
                  </article>;
                })}
              </div>
            </section>
          )}

          {(skills.length > 0 || (resume.awards || []).length > 0 || resume.summary || onEditField) && (
            <div className="resume-template-bottom">
              {(skills.length > 0 || onEditField) && (
                <section className="resume-template-section resume-template-bottom-left">
                  <h2 className="resume-template-section-title">专业技能</h2>
                  <ul className="resume-template-skills">
                    {skills.length > 0
                      ? skills.map((skill, index) => <li key={`${skill}-${index}`}><EditableText value={skill} label="技能" path={`skills.${index}.skill`} onEditField={onEditField} /></li>)
                      : <li><EditableText value={resume.skills} label="专业技能" path="skills" onEditField={onEditField} placeholder="点击添加技能" /></li>}
                  </ul>
                </section>
              )}
              <div className="resume-template-bottom-right">
                {(resume.awards || []).length > 0 && (
                  <section className="resume-template-section">
                    <h2 className="resume-template-section-title">荣誉奖项</h2>
                    <ul className="resume-template-awards">
                      {(resume.awards || []).map((award, index) => (
                        <li key={award.sourceId || index}>
                          <span><EditableText value={award.title} label="荣誉名称" path={`awards.${award.sourceId || index}.title`} onEditField={onEditField} /></span><span className="resume-template-period"><EditableText value={award.year} label="获奖时间" path={`awards.${award.sourceId || index}.year`} onEditField={onEditField} /></span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {(resume.summary || onEditField) && (
                  <section className="resume-template-section">
                    <h2 className="resume-template-section-title">自我评价</h2>
                    <p className="resume-template-summary"><EditableText value={resume.summary} label="自我评价" path="summary" onEditField={onEditField} multiline /></p>
                  </section>
                )}
              </div>
            </div>
          )}
          </main>
        </div>
      </article>
      {isOverflowing && (
        <p className="resume-template-overflow-warning" role="status" style={{ marginTop: `${12 + overflowNoticeOffset}px` }}>
          当前内容超出一页预览区域。内容未被截断，分页和超页处理仍待完善。
        </p>
      )}
    </div>
  );
};
