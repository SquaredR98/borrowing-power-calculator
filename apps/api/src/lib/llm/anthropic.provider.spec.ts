import { toAnthropicMessages } from './anthropic.provider.js';

describe('toAnthropicMessages', () => {
  it('re-sends Claude content unchanged and groups consecutive tool results into one user message', () => {
    const raw = [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'tool_use', id: 't1', name: 'calculate_borrowing_power', input: {} },
      { type: 'tool_use', id: 't2', name: 'rank_borrowing_constraints', input: {} },
    ];
    const out = toAnthropicMessages([
      { role: 'user', content: 'What if…?' },
      { role: 'assistant', content: '', toolCalls: [], raw },
      { role: 'tool', toolCallId: 't1', name: 'calculate_borrowing_power', content: '{}' },
      {
        role: 'tool',
        toolCallId: 't2',
        name: 'rank_borrowing_constraints',
        content: '{"error":"x"}',
        isError: true,
      },
    ]);

    expect(out).toHaveLength(3);
    expect(out[1]).toEqual({ role: 'assistant', content: raw });
    expect(out[2]).toEqual({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 't1', content: '{}' },
        { type: 'tool_result', tool_use_id: 't2', content: '{"error":"x"}', is_error: true },
      ],
    });
  });

  it('keeps earlier chat turns as plain text', () => {
    expect(
      toAnthropicMessages([
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello', toolCalls: [] },
        { role: 'user', content: 'Why?' },
      ]),
    ).toEqual([
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
      { role: 'user', content: 'Why?' },
    ]);
  });
});
