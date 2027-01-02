'use client'

import * as React from 'react'
import { Questionnaire as QuestionnairePrimitive } from '@shadcn/react/questionnaire'
import { cn } from 'cn'

import { buttonVariants, type Button } from './button.tsx'
import { CheckIcon } from 'lucide-react'

function Questionnaire({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Root>) {
    return (
        <QuestionnairePrimitive.Root
            data-slot="questionnaire"
            className={cn(
                'tp:flex tp:w-full tp:min-w-0 tp:flex-col tp:gap-4',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireProgress({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Progress>) {
    return (
        <QuestionnairePrimitive.Progress
            data-slot="questionnaire-progress"
            className={cn(
                'tp:min-h-[1lh] tp:w-fit tp:min-w-[14ch] tp:text-xs tp:font-medium tp:text-muted-foreground tp:tabular-nums',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireItem({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Item>) {
    return (
        <QuestionnairePrimitive.Item
            data-slot="questionnaire-item"
            className={cn(
                'tp:flex tp:min-w-0 tp:flex-col tp:gap-4 tp:border-0 tp:p-0 tp:outline-none',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireTitle({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Title>) {
    return (
        <QuestionnairePrimitive.Title
            data-slot="questionnaire-title"
            className={cn(
                'tp: tp:text-base tp:leading-snug tp:font-medium tp:text-pretty tp:[&:not(:has(~[data-slot=questionnaire-description]))]:mb-4',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireDescription({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Description>) {
    return (
        <QuestionnairePrimitive.Description
            data-slot="questionnaire-description"
            className={cn(
                'tp:text-sm tp:text-pretty tp:text-muted-foreground',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireChoices({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Choices>) {
    return (
        <QuestionnairePrimitive.Choices
            data-slot="questionnaire-choices"
            className={cn(
                'tp:group/questionnaire-choices tp:grid tp:min-w-0 tp:gap-2',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnaireChoice({
    children,
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Choice>) {
    return (
        <QuestionnairePrimitive.Choice
            data-slot="questionnaire-choice"
            className={cn(
                'tp:group/questionnaire-choice tp:relative tp:flex tp:min-h-11 tp:cursor-pointer tp:items-start tp:gap-2.5 tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:px-3 tp:py-2.5 tp:text-start tp:text-sm tp:transition-colors tp:outline-none tp:select-none tp:hover:bg-muted/50 tp:has-[>input:focus-visible]:border-ring tp:has-[>input:focus-visible]:ring-3 tp:has-[>input:focus-visible]:ring-ring/50 tp:data-invalid:border-destructive tp:dark:bg-input/20 tp:data-checked:border-primary/40 tp:data-checked:bg-muted tp:dark:data-checked:bg-muted',
                'tp:data-disabled:pointer-events-none tp:data-disabled:cursor-not-allowed tp:data-disabled:opacity-50',
                className,
            )}
            {...props}
        >
            <QuestionnairePrimitive.ChoiceInput
                data-slot="questionnaire-choice-input"
                className="tp:absolute tp:inset-0 tp:z-10 tp:size-full tp:cursor-pointer tp:opacity-0"
            />
            <span
                aria-hidden="true"
                data-slot="questionnaire-choice-indicator"
                className="tp:pointer-events-none tp:relative tp:flex tp:size-4 tp:shrink-0 tp:translate-y-[--spacing(0.45)] tp:items-center tp:justify-center tp:rounded-[4px] tp:border tp:border-input tp:group-has-data-[slot=questionnaire-choice-description]/questionnaire-choice:translate-y-0.5 tp:group-data-[type=radio]/questionnaire-choice:rounded-full tp:group-data-checked/questionnaire-choice:border-primary tp:group-data-checked/questionnaire-choice:bg-primary tp:group-data-checked/questionnaire-choice:text-primary-foreground tp:dark:bg-input/30 tp:dark:group-data-checked/questionnaire-choice:bg-primary"
            >
                <span
                    data-slot="questionnaire-choice-indicator-dot"
                    className="tp:hidden tp:size-2 tp:rounded-full tp:bg-primary-foreground tp:group-data-[type=checkbox]/questionnaire-choice:hidden tp:group-data-checked/questionnaire-choice:block"
                />
                <CheckIcon
                    data-slot="questionnaire-choice-indicator-check"
                    className="tp:hidden tp:size-3.5 tp:group-data-[type=radio]/questionnaire-choice:hidden tp:group-data-checked/questionnaire-choice:block"
                />
            </span>
            <QuestionnairePrimitive.ChoiceLabel
                data-slot="questionnaire-choice-label"
                className="tp:flex tp:min-w-0 tp:flex-1 tp:flex-col tp:gap-0.5 tp:leading-snug"
            >
                {children}
            </QuestionnairePrimitive.ChoiceLabel>
            <QuestionnairePrimitive.ChoiceShortcut
                data-slot="questionnaire-choice-shortcut"
                className="tp:pointer-events-none tp:ms-auto tp:hidden tp:size-5 tp:shrink-0 tp:translate-y-[--spacing(0.45)] tp:items-center tp:justify-center tp:rounded-md tp:border tp:border-input tp:bg-background tp:font-mono tp:text-[0.625rem] tp:leading-none tp:font-medium tp:text-muted-foreground tp:group-has-data-[slot=questionnaire-choice-description]/questionnaire-choice:translate-y-0.5 tp:group-data-[shortcut]/questionnaire-choice:inline-flex"
            />
        </QuestionnairePrimitive.Choice>
    )
}

function QuestionnaireChoiceDescription({
    className,
    ...props
}: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="questionnaire-choice-description"
            className={cn('tp:text-muted-foreground', className)}
            {...props}
        />
    )
}

function QuestionnaireInput({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Input>) {
    return (
        <div
            data-slot="questionnaire-input-wrapper"
            className="tp:group/questionnaire-input tp:relative tp:w-full tp:min-w-0"
        >
            <QuestionnairePrimitive.Input
                data-slot="questionnaire-input"
                className={cn(
                    'tp:h-8 tp:min-h-11 tp:w-full tp:min-w-0 tp:rounded-lg tp:border tp:border-input tp:bg-transparent tp:px-2.5 tp:py-1 tp:text-base tp:transition-[color,box-shadow,background-color] tp:outline-none tp:focus-visible:border-ring tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50 tp:disabled:pointer-events-none tp:disabled:cursor-not-allowed tp:disabled:bg-input/50 tp:disabled:opacity-50 tp:aria-invalid:border-destructive tp:aria-invalid:ring-3 tp:aria-invalid:ring-destructive/20 tp:sm:min-h-0 tp:md:text-sm tp:dark:bg-input/30 tp:dark:disabled:bg-input/80 tp:dark:aria-invalid:border-destructive/50 tp:dark:aria-invalid:ring-destructive/40',
                    'tp:selection:bg-primary tp:selection:text-primary-foreground tp:placeholder:text-muted-foreground',
                    className,
                )}
                {...props}
            />
        </div>
    )
}

function QuestionnaireError({
    className,
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Error>) {
    return (
        <QuestionnairePrimitive.Error
            data-slot="questionnaire-error"
            className={cn('tp:mt-2 tp:text-sm tp:text-destructive', className)}
            {...props}
        />
    )
}

function QuestionnaireActions({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="questionnaire-actions"
            className={cn(
                'tp:grid tp:min-h-11 tp:w-full tp:grid-cols-[minmax(0,1fr)_auto_auto] tp:items-center tp:gap-2 tp:sm:min-h-8',
                className,
            )}
            {...props}
        />
    )
}

function QuestionnairePrevious({
    children,
    className,
    size = 'default',
    variant = 'outline',
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Previous> &
    Pick<React.ComponentProps<typeof Button>, 'size' | 'variant'>) {
    return (
        <QuestionnairePrimitive.Previous
            data-slot="questionnaire-previous"
            data-size={size}
            data-variant={variant}
            className={cn(
                buttonVariants({ size, variant }),
                'tp:col-start-1 tp:row-start-1 tp:min-h-11 tp:justify-self-start tp:sm:min-h-0',
                className,
            )}
            {...props}
        >
            {children ?? 'Previous'}
        </QuestionnairePrimitive.Previous>
    )
}

function QuestionnaireSkip({
    children,
    className,
    size = 'default',
    variant = 'outline',
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Skip> &
    Pick<React.ComponentProps<typeof Button>, 'size' | 'variant'>) {
    return (
        <QuestionnairePrimitive.Skip
            data-slot="questionnaire-skip"
            data-size={size}
            data-variant={variant}
            className={cn(
                buttonVariants({ size, variant }),
                'tp:col-start-2 tp:row-start-1 tp:min-h-11 tp:justify-self-end tp:sm:min-h-0',
                className,
            )}
            {...props}
        >
            {children ?? 'Skip'}
        </QuestionnairePrimitive.Skip>
    )
}

function QuestionnaireNext({
    children,
    className,
    size = 'default',
    variant = 'default',
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Next> &
    Pick<React.ComponentProps<typeof Button>, 'size' | 'variant'>) {
    return (
        <QuestionnairePrimitive.Next
            data-slot="questionnaire-next"
            data-size={size}
            data-variant={variant}
            className={cn(
                buttonVariants({ size, variant }),
                'tp:col-start-3 tp:row-start-1 tp:min-h-11 tp:justify-self-end tp:sm:min-h-0',
                className,
            )}
            {...props}
        >
            {children ?? 'Next'}
        </QuestionnairePrimitive.Next>
    )
}

function QuestionnaireSubmit({
    children,
    className,
    size = 'default',
    variant = 'default',
    ...props
}: React.ComponentProps<typeof QuestionnairePrimitive.Submit> &
    Pick<React.ComponentProps<typeof Button>, 'size' | 'variant'>) {
    return (
        <QuestionnairePrimitive.Submit
            data-slot="questionnaire-submit"
            data-size={size}
            data-variant={variant}
            className={cn(
                buttonVariants({ size, variant }),
                'tp:col-start-3 tp:row-start-1 tp:min-h-11 tp:justify-self-end tp:sm:min-h-0',
                className,
            )}
            {...props}
        >
            {children ?? 'Submit'}
        </QuestionnairePrimitive.Submit>
    )
}

export {
    Questionnaire,
    QuestionnaireActions,
    QuestionnaireChoice,
    QuestionnaireChoiceDescription,
    QuestionnaireChoices,
    QuestionnaireDescription,
    QuestionnaireError,
    QuestionnaireInput,
    QuestionnaireItem,
    QuestionnaireNext,
    QuestionnairePrevious,
    QuestionnaireProgress,
    QuestionnaireSkip,
    QuestionnaireSubmit,
    QuestionnaireTitle,
}
