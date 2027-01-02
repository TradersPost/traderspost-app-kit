import type { Account } from '@traderspost/accounts'
import { plural } from '@traderspost/accounts/text'
import type { Results } from '@traderspost/analytics'
import { qualityTexts } from '@traderspost/analytics/text'
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@traderspost/ui/collapsible'
import { cn } from 'cn'
import { ChevronRightIcon } from 'lucide-react'
import { useStore } from './use-store.ts'

/** What is missing from the numbers, or nothing when all is known. Have it on every page that shows them. */
export function QualityNote({
    results,
    accounts = [],
    className = '',
}: {
    results: Results
    /** For their names. */
    accounts?: Account[]
    className?: string
}) {
    useStore(results)
    const quality = results.summary.now?.dataQuality
    if (quality === undefined) {
        return null
    }
    const { account } = results.filters
    const modes = new Set(quality.connections.map(({ mode }) => mode))
    const texts = [
        ...(account === null && modes.size > 1
            ? [
                  'Real money and paper are together here. Choose an account to see them apart.',
              ]
            : []),
        ...qualityTexts(quality, accounts),
    ]
    if (texts.length === 0) {
        return null
    }

    return (
        <Collapsible className={cn('tp-quality', className)}>
            <CollapsibleTrigger className="tp:group tp:flex tp:cursor-pointer tp:items-center tp:gap-1 tp:rounded-sm tp:outline-none tp:hover:text-foreground tp:focus-visible:ring-3 tp:focus-visible:ring-ring/50">
                <ChevronRightIcon className="tp:size-4 tp:transition-transform tp:group-data-panel-open:rotate-90" />
                {plural(texts.length, 'thing')} to know about these numbers
            </CollapsibleTrigger>
            {/* The search of the browser finds the words in it while it is closed. */}
            <CollapsibleContent hiddenUntilFound>
                <ul>
                    {texts.map(text => (
                        <li key={text}>{text}</li>
                    ))}
                </ul>
            </CollapsibleContent>
        </Collapsible>
    )
}
