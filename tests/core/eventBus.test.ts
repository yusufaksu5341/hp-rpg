import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus';

type TestEvents = { ping: number; named: { name: string } };

describe('EventBus', () => {
  it('delivers payloads to listeners', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    bus.on('ping', fn);
    bus.emit('ping', 3);
    expect(fn).toHaveBeenCalledWith(3);
  });

  it('on() returns an unsubscribe function', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    const off = bus.on('ping', fn);
    off();
    bus.emit('ping', 1);
    expect(fn).not.toHaveBeenCalled();
  });

  it('once() fires a single time', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    bus.once('named', fn);
    bus.emit('named', { name: 'a' });
    bus.emit('named', { name: 'b' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ name: 'a' });
  });

  it('a throwing listener does not stop the others', () => {
    const bus = new EventBus<TestEvents>();
    const errors: unknown[] = [];
    bus.onError = (e) => errors.push(e);
    const after = vi.fn();
    bus.on('ping', () => {
      throw new Error('boom');
    });
    bus.on('ping', after);
    bus.emit('ping', 1);
    expect(after).toHaveBeenCalled();
    expect(errors).toHaveLength(1);
  });

  it('a listener that unsubscribes during emit does not skip its neighbour', () => {
    const bus = new EventBus<TestEvents>();
    const second = vi.fn();
    const off = bus.on('ping', () => off());
    bus.on('ping', second);
    bus.emit('ping', 1);
    expect(second).toHaveBeenCalled();
  });

  it('clear() removes every listener', () => {
    const bus = new EventBus<TestEvents>();
    const fn = vi.fn();
    bus.on('ping', fn);
    bus.clear();
    bus.emit('ping', 1);
    expect(fn).not.toHaveBeenCalled();
  });
});
