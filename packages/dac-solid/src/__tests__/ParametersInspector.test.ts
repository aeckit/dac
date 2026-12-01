import { describe, it, expect, vi } from 'vitest';
import { createComponent, createSignal } from 'solid-js';
import { render } from '@solidjs/web';
import {
  DocumentParametersInspector,
  ConstructReferenceInspector,
} from '../components/ParametersInspector';

describe('ParametersInspector live input behavior', () => {
  it('updates document string and number parameters live on keystroke without remounting the input', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const [doc, setDoc] = createSignal<any>({
      parameters: {
        name: { type: 'string', default: 'JOHN M. DOE', label: 'Engineer Name' },
        diameter: { type: 'number', default: 1.75, label: 'Diameter (in)' },
      },
    });

    const builder = {
      mutateDocument: vi.fn((fn: (d: any) => void) => {
        const clone = JSON.parse(JSON.stringify(doc()));
        fn(clone);
        setDoc(clone);
      }),
    };

    const dispose = render(
      () =>
        createComponent(DocumentParametersInspector, {
          parameters: () => doc().parameters,
          builder: () => builder,
        }),
      container
    );

    const inputs = container.querySelectorAll('input[type="text"]') as NodeListOf<HTMLInputElement>;
    expect(inputs).toHaveLength(2);
    const nameInput = inputs[0];
    const diamInput = inputs[1];
    expect(nameInput.value).toBe('JOHN M. DOE');
    expect(diamInput.value).toBe('1.75');

    nameInput.focus();
    nameInput.value = 'JANE A. SMITH';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();

    expect(builder.mutateDocument).toHaveBeenCalledTimes(1);
    expect(doc().parameters.name.value).toBe('JANE A. SMITH');
    // Same DOM input node preserved (not remounted by <For>)
    expect(container.querySelectorAll('input[type="text"]')[0]).toBe(nameInput);

    diamInput.focus();
    diamInput.value = '2.';
    diamInput.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
    expect(doc().parameters.diameter.value).toBeUndefined(); // intermediate decimal skipped

    diamInput.value = '2.0';
    diamInput.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
    expect(doc().parameters.diameter.value).toBe(2);

    dispose();
    container.remove();
  });

  it('updates ConstructReference parameterOverrides live via onInput', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const nestedDocs = new Map<string, any>([
      [
        'us-pe-stamp-dc',
        {
          type: 'CAD::Construct',
          parameters: {
            licenseNumber: { type: 'string', default: 'PE000000', label: 'License Number' },
          },
        },
      ],
    ]);

    const [shape, setShape] = createSignal<any>({
      type: 'ConstructReference',
      constructId: 'us-pe-stamp-dc',
      parameterOverrides: {},
    });

    const updateShape = vi.fn((_id: string, props: any) => {
      setShape((prev: any) => ({ ...prev, ...props }));
    });

    const dispose = render(
      () =>
        createComponent(ConstructReferenceInspector, {
          shape,
          currentId: 'stamp_1',
          nestedDocs: () => nestedDocs,
          updateShape,
        }),
      container
    );

    const input = container.querySelector('input[type="text"]') as HTMLInputElement;
    expect(input.value).toBe('PE000000');

    input.value = '001234';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(updateShape).toHaveBeenCalledWith('stamp_1', {
      parameterOverrides: { licenseNumber: '001234' },
    });

    dispose();
    container.remove();
  });
});
