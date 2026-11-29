import Event from "sap/ui/base/Event";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./WebMcpTool" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $WebMcpToolSettings extends $ElementSettings {
        name?: string | PropertyBindingInfo;
        title?: string | PropertyBindingInfo;
        description?: string | PropertyBindingInfo;
        inputSchema?: (object | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional JSON Schema for structured tool results (`webmcp-types` ≥ 0.2).
        Omit for plain / free-form return values.
         */
        outputSchema?: (object | null) | PropertyBindingInfo | `{${string}}`;
        execute?: (WebMcpExecuteFn | null) | PropertyBindingInfo | `{${string}}`;
        readOnlyHint?: boolean | PropertyBindingInfo | `{${string}}`;
        untrustedContentHint?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Significant / hard-to-reverse side effects (booking, payments, …).
         */
        consequentialHint?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Tool is meant for developer/debug tooling rather than end users.
         */
        debuggingHint?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Secure origins this tool is exposed to (cross-origin), e.g. `["https://partner.example"]`.
         */
        exposedTo?: (object | null) | PropertyBindingInfo | `{${string}}`;
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * When true, writes register / execute / unregister messages via `sap/base/Log`
        (browser console filter: ui5.webmcp.WebMcpTool).
         */
        debug?: boolean | PropertyBindingInfo | `{${string}}`;
        registered?: (event: WebMcpTool$RegisteredEvent) => void;
        unregistered?: (event: WebMcpTool$UnregisteredEvent) => void;

        /**
         * Fired after a successful tool invocation (property `execute` is the handler).
         */
        executed?: (event: WebMcpTool$ExecutedEvent) => void;
        executeFailed?: (event: WebMcpTool$ExecuteFailedEvent) => void;
    }

    export default interface WebMcpTool {

        // property: name
        getName(): string;
        setName(name: string): this;

        // property: title
        getTitle(): string;
        setTitle(title: string): this;

        // property: description
        getDescription(): string;
        setDescription(description: string): this;

        // property: inputSchema
        getInputSchema(): object | null;
        setInputSchema(inputSchema: object | null): this;

        // property: outputSchema

        /**
         * Optional JSON Schema for structured tool results (`webmcp-types` ≥ 0.2).
        Omit for plain / free-form return values.
         */
        getOutputSchema(): object | null;

        /**
         * Optional JSON Schema for structured tool results (`webmcp-types` ≥ 0.2).
        Omit for plain / free-form return values.
         */
        setOutputSchema(outputSchema: object | null): this;

        // property: execute
        getExecute(): WebMcpExecuteFn | null;
        setExecute(execute: WebMcpExecuteFn | null): this;

        // property: readOnlyHint
        getReadOnlyHint(): boolean;
        setReadOnlyHint(readOnlyHint: boolean): this;

        // property: untrustedContentHint
        getUntrustedContentHint(): boolean;
        setUntrustedContentHint(untrustedContentHint: boolean): this;

        // property: consequentialHint

        /**
         * Significant / hard-to-reverse side effects (booking, payments, …).
         */
        getConsequentialHint(): boolean;

        /**
         * Significant / hard-to-reverse side effects (booking, payments, …).
         */
        setConsequentialHint(consequentialHint: boolean): this;

        // property: debuggingHint

        /**
         * Tool is meant for developer/debug tooling rather than end users.
         */
        getDebuggingHint(): boolean;

        /**
         * Tool is meant for developer/debug tooling rather than end users.
         */
        setDebuggingHint(debuggingHint: boolean): this;

        // property: exposedTo

        /**
         * Secure origins this tool is exposed to (cross-origin), e.g. `["https://partner.example"]`.
         */
        getExposedTo(): object | null;

        /**
         * Secure origins this tool is exposed to (cross-origin), e.g. `["https://partner.example"]`.
         */
        setExposedTo(exposedTo: object | null): this;

        // property: enabled
        getEnabled(): boolean;
        setEnabled(enabled: boolean): this;

        // property: debug

        /**
         * When true, writes register / execute / unregister messages via `sap/base/Log`
        (browser console filter: ui5.webmcp.WebMcpTool).
         */
        getDebug(): boolean;

        /**
         * When true, writes register / execute / unregister messages via `sap/base/Log`
        (browser console filter: ui5.webmcp.WebMcpTool).
         */
        setDebug(debug: boolean): this;

        // event: registered
        attachRegistered(fn: (event: WebMcpTool$RegisteredEvent) => void, listener?: object): this;
        attachRegistered<CustomDataType extends object>(data: CustomDataType, fn: (event: WebMcpTool$RegisteredEvent, data: CustomDataType) => void, listener?: object): this;
        detachRegistered(fn: (event: WebMcpTool$RegisteredEvent) => void, listener?: object): this;
        fireRegistered(parameters?: WebMcpTool$RegisteredEventParameters): this;

        // event: unregistered
        attachUnregistered(fn: (event: WebMcpTool$UnregisteredEvent) => void, listener?: object): this;
        attachUnregistered<CustomDataType extends object>(data: CustomDataType, fn: (event: WebMcpTool$UnregisteredEvent, data: CustomDataType) => void, listener?: object): this;
        detachUnregistered(fn: (event: WebMcpTool$UnregisteredEvent) => void, listener?: object): this;
        fireUnregistered(parameters?: WebMcpTool$UnregisteredEventParameters): this;

        // event: executed

        /**
         * Fired after a successful tool invocation (property `execute` is the handler).
         */
        attachExecuted(fn: (event: WebMcpTool$ExecutedEvent) => void, listener?: object): this;

        /**
         * Fired after a successful tool invocation (property `execute` is the handler).
         */
        attachExecuted<CustomDataType extends object>(data: CustomDataType, fn: (event: WebMcpTool$ExecutedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired after a successful tool invocation (property `execute` is the handler).
         */
        detachExecuted(fn: (event: WebMcpTool$ExecutedEvent) => void, listener?: object): this;

        /**
         * Fired after a successful tool invocation (property `execute` is the handler).
         */
        fireExecuted(parameters?: WebMcpTool$ExecutedEventParameters): this;

        // event: executeFailed
        attachExecuteFailed(fn: (event: WebMcpTool$ExecuteFailedEvent) => void, listener?: object): this;
        attachExecuteFailed<CustomDataType extends object>(data: CustomDataType, fn: (event: WebMcpTool$ExecuteFailedEvent, data: CustomDataType) => void, listener?: object): this;
        detachExecuteFailed(fn: (event: WebMcpTool$ExecuteFailedEvent) => void, listener?: object): this;
        fireExecuteFailed(parameters?: WebMcpTool$ExecuteFailedEventParameters): this;
    }

    /**
     * Interface describing the parameters of WebMcpTool's 'registered' event.
     */
    // eslint-disable-next-line
    export interface WebMcpTool$RegisteredEventParameters {
    }

    /**
     * Interface describing the parameters of WebMcpTool's 'unregistered' event.
     */
    // eslint-disable-next-line
    export interface WebMcpTool$UnregisteredEventParameters {
    }

    /**
     * Interface describing the parameters of WebMcpTool's 'executed' event.
     * Fired after a successful tool invocation (property `execute` is the handler).
     */
    export interface WebMcpTool$ExecutedEventParameters {
        input?: object | null;
        result?: any;
    }

    /**
     * Interface describing the parameters of WebMcpTool's 'executeFailed' event.
     */
    export interface WebMcpTool$ExecuteFailedEventParameters {
        input?: object | null;
        error?: any;
    }

    /**
     * Type describing the WebMcpTool's 'registered' event.
     */
    export type WebMcpTool$RegisteredEvent = Event<WebMcpTool$RegisteredEventParameters>;

    /**
     * Type describing the WebMcpTool's 'unregistered' event.
     */
    export type WebMcpTool$UnregisteredEvent = Event<WebMcpTool$UnregisteredEventParameters>;

    /**
     * Type describing the WebMcpTool's 'executed' event.
     * Fired after a successful tool invocation (property `execute` is the handler).
     */
    export type WebMcpTool$ExecutedEvent = Event<WebMcpTool$ExecutedEventParameters>;

    /**
     * Type describing the WebMcpTool's 'executeFailed' event.
     */
    export type WebMcpTool$ExecuteFailedEvent = Event<WebMcpTool$ExecuteFailedEventParameters>;
}
