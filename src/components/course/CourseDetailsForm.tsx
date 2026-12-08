import { AlertCircle } from 'lucide-react';
import type { Audience, Course } from '../../types/course';
import { AUDIENCES, COURSE_CATEGORIES } from '../../types/course';
import type { DetailsErrors } from '../../services/course/courseValidation';
import { SelectField } from '../ui/SelectField';
import { TextField } from '../ui/TextField';
import { SectionCard } from './ui/CourseBadges';
import { ImageUpload, ListEditor, NumberField, TextAreaField } from './ui/Fields';

export interface CourseDetailsFormProps {
  course: Course;
  onChange: (patch: Partial<Course>) => void;
  errors: DetailsErrors;
}

const AUDIENCE_HINT: Record<Audience, string> = {
  special_educator: 'Resource teachers and inclusion specialists',
  teacher: 'Regular classroom teachers',
  parent: 'Parents and caregivers',
};

export function CourseDetailsForm({ course, onChange, errors }: CourseDetailsFormProps) {
  const hours = Math.floor(course.durationMinutes / 60);
  const minutes = course.durationMinutes % 60;

  const toggleAudience = (audience: Audience) => {
    const audiences = course.audiences.includes(audience)
      ? course.audiences.filter((a) => a !== audience)
      : [...course.audiences, audience];
    // Keep per-audience access rules in step with the selected audiences.
    const audienceAccess = audiences.map(
      (a) =>
        course.access.audienceAccess.find((entry) => entry.audience === a) ?? {
          audience: a,
          enrollment: course.access.enrollmentMode,
          mandatory: false,
          certificateEligible: true,
        },
    );
    onChange({ audiences, access: { ...course.access, audienceAccess } });
  };

  return (
    <div className="cm-form-layout">
      <div className="cm-form-layout__main">
        <SectionCard title="Course information" description="What learners see in the course catalogue.">
          <div className="cm-form-grid">
            <TextField
              className="cm-span-2"
              label="Course name"
              required
              value={course.name}
              maxLength={120}
              placeholder="e.g. Foundations of Inclusive Education"
              error={errors.name}
              onChange={(name) => onChange({ name })}
            />
            <TextAreaField
              className="cm-span-2"
              label="Course description"
              required
              rows={4}
              maxLength={600}
              value={course.description}
              placeholder="A short summary of what the course covers and who it is for."
              error={errors.description}
              onChange={(description) => onChange({ description })}
            />
            <SelectField
              label="Course category"
              required
              value={course.category}
              options={COURSE_CATEGORIES}
              placeholder="Select category"
              error={errors.category}
              onChange={(category) => onChange({ category })}
            />
            <div className="field">
              <span className="field__label">
                Course duration<span className="field__required" aria-hidden="true">*</span>
              </span>
              <div className="cm-duration">
                <NumberField
                  label="Hours"
                  labelHidden
                  value={hours || null}
                  min={0}
                  max={500}
                  suffix="h"
                  placeholder="0"
                  onChange={(value) => onChange({ durationMinutes: Math.max(0, value ?? 0) * 60 + minutes })}
                />
                <NumberField
                  label="Minutes"
                  labelHidden
                  value={minutes || null}
                  min={0}
                  max={59}
                  step={5}
                  suffix="min"
                  placeholder="0"
                  onChange={(value) => onChange({ durationMinutes: hours * 60 + Math.min(59, Math.max(0, value ?? 0)) })}
                />
              </div>
              {errors.durationMinutes ? (
                <p className="field__error">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{errors.durationMinutes}</span>
                </p>
              ) : (
                <p className="field__hint">Expected total learning time.</p>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Learning goals" description="Shown on the course page and the introduction.">
          <div className="cm-form-grid">
            <ListEditor
              label="Learning objectives"
              items={course.objectives}
              onChange={(objectives) => onChange({ objectives })}
              placeholder="e.g. Identify early signs of learning difficulties"
              addLabel="Add"
            />
            <ListEditor
              label="Prerequisites"
              items={course.prerequisites}
              onChange={(prerequisites) => onChange({ prerequisites })}
              placeholder="e.g. Completed PI orientation"
              addLabel="Add"
              hint="Leave empty if anyone can start the course."
            />
          </div>
        </SectionCard>
      </div>

      <div className="cm-form-layout__side">
        <SectionCard title="Thumbnail">
          <ImageUpload
            label="Course thumbnail"
            value={course.thumbnail}
            onChange={(thumbnail) => onChange({ thumbnail })}
            hint="16:9 works best. A coloured tile is generated if you skip this."
          />
        </SectionCard>

        <SectionCard title="Target audience" description="Who this course is designed for. Select one or more.">
          <fieldset className="cm-audience-picker" aria-describedby={errors.audiences ? 'audience-error' : undefined}>
            <legend className="sr-only">Target audience</legend>
            {AUDIENCES.map((audience) => {
              const checked = course.audiences.includes(audience.id);
              return (
                <label key={audience.id} className={`cm-audience-option${checked ? ' is-selected' : ''}`}>
                  <input type="checkbox" checked={checked} onChange={() => toggleAudience(audience.id)} />
                  <span className="cm-audience-option__text">
                    <span className="cm-audience-option__name">{audience.name}</span>
                    <span className="cm-audience-option__hint">{AUDIENCE_HINT[audience.id]}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          {errors.audiences ? (
            <p className="field__error" id="audience-error">
              <AlertCircle size={14} aria-hidden="true" />
              <span>{errors.audiences}</span>
            </p>
          ) : null}
        </SectionCard>
      </div>
    </div>
  );
}
