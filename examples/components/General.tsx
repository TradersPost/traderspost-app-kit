// A few of the general components of `@traderspost/ui`, with one for trading among them.
import type { AccountBook } from '@traderspost/accounts'
import { Button, PositionsTable } from '@traderspost/react'
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@traderspost/ui/accordion'
import { Badge } from '@traderspost/ui/badge'
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@traderspost/ui/card'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@traderspost/ui/dropdown-menu'
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '@traderspost/ui/empty'
import { Field, FieldDescription, FieldLabel } from '@traderspost/ui/field'
import { Input } from '@traderspost/ui/input'
import { Switch } from '@traderspost/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@traderspost/ui/tabs'

export const General = ({ book }: { book: AccountBook }) => (
    <div className="cards">
        <Card>
            <CardHeader>
                <CardTitle>
                    My trades <Badge variant="secondary">Paper</Badge>
                </CardTitle>
                <CardDescription>A table for trading in a card</CardDescription>
            </CardHeader>
            <CardContent>
                <Tabs defaultValue="open">
                    <TabsList>
                        <TabsTrigger value="open">Open</TabsTrigger>
                        <TabsTrigger value="notes">Notes</TabsTrigger>
                    </TabsList>
                    <TabsContent value="open">
                        <PositionsTable book={book} />
                    </TabsContent>
                    <TabsContent value="notes">
                        <Empty>
                            <EmptyHeader>
                                <EmptyTitle>No notes</EmptyTitle>
                                <EmptyDescription>
                                    Write down why you took a trade.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </TabsContent>
                </Tabs>
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent className="stack">
                <Field>
                    <FieldLabel htmlFor="journal">Name</FieldLabel>
                    <Input id="journal" defaultValue="My journal" />
                    <FieldDescription>Only you see it.</FieldDescription>
                </Field>
                <Field orientation="horizontal">
                    <FieldLabel htmlFor="weekly">
                        A summary each week
                    </FieldLabel>
                    <Switch id="weekly" defaultChecked />
                </Field>
                <div className="row">
                    <Button look="main">Save</Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger render={<Button />}>
                            More
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            <DropdownMenuItem>Copy</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive">
                                Delete
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Questions</CardTitle>
            </CardHeader>
            <CardContent>
                <Accordion defaultValue={['where']}>
                    <AccordionItem value="where">
                        <AccordionTrigger>Where are my notes?</AccordionTrigger>
                        <AccordionContent>In this browser.</AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="share">
                        <AccordionTrigger>Can I share them?</AccordionTrigger>
                        <AccordionContent>
                            Not from here. Copy them first.
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </CardContent>
        </Card>
    </div>
)
