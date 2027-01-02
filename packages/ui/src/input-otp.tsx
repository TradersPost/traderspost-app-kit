import * as React from 'react'
import { cn } from 'cn'
import { OTPInput, OTPInputContext } from 'input-otp'
import { MinusIcon } from 'lucide-react'

function InputOTP({
    className,
    containerClassName,
    ...props
}: React.ComponentProps<typeof OTPInput> & {
    containerClassName?: string
}) {
    return (
        <OTPInput
            data-slot="input-otp"
            containerClassName={cn(
                'cn-input-otp flex items-center has-disabled:opacity-50',
                containerClassName,
            )}
            spellCheck={false}
            className={cn('tp:disabled:cursor-not-allowed', className)}
            {...props}
        />
    )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="input-otp-group"
            className={cn(
                'tp:flex tp:items-center tp:rounded-lg tp:has-aria-invalid:border-destructive tp:has-aria-invalid:ring-3 tp:has-aria-invalid:ring-destructive/20 tp:dark:has-aria-invalid:ring-destructive/40',
                className,
            )}
            {...props}
        />
    )
}

function InputOTPSlot({
    index,
    className,
    ...props
}: React.ComponentProps<'div'> & {
    index: number
}) {
    const inputOTPContext = React.useContext(OTPInputContext)
    const { char, hasFakeCaret, isActive } = inputOTPContext?.slots[index] ?? {}

    return (
        <div
            data-slot="input-otp-slot"
            data-active={isActive}
            className={cn(
                'tp:relative tp:flex tp:size-8 tp:items-center tp:justify-center tp:border-y tp:border-r tp:border-input tp:text-sm tp:transition-all tp:outline-none tp:first:rounded-l-lg tp:first:border-l tp:last:rounded-r-lg tp:aria-invalid:border-destructive tp:data-[active=true]:z-10 tp:data-[active=true]:border-ring tp:data-[active=true]:ring-3 tp:data-[active=true]:ring-ring/50 tp:data-[active=true]:aria-invalid:border-destructive tp:data-[active=true]:aria-invalid:ring-destructive/20 tp:dark:bg-input/30 tp:dark:data-[active=true]:aria-invalid:ring-destructive/40',
                className,
            )}
            {...props}
        >
            {char}
            {hasFakeCaret && (
                <div className="tp:pointer-events-none tp:absolute tp:inset-0 tp:flex tp:items-center tp:justify-center">
                    <div className="tp:h-4 tp:w-px tp:animate-caret-blink tp:bg-foreground tp:duration-1000" />
                </div>
            )}
        </div>
    )
}

function InputOTPSeparator({ ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="input-otp-separator"
            className="tp:flex tp:items-center tp:[&_svg:not([class*=size-])]:size-4"
            role="separator"
            {...props}
        >
            <MinusIcon />
        </div>
    )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
