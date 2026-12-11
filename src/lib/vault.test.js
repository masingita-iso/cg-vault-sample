import { describe, expect, it } from 'vitest';
import { creditOf, isBandlabUrl, formatTime } from './tags.js';
import { canEditSong, canManagePlaylist, canAddToPlaylist, canRemoveItem, canSeePlaylist } from './can.js';

describe('creditOf', () => {
  it('sorts solo, collab and group tracks', () => {
    expect(creditOf(['tony'])).toBe('solo');
    expect(creditOf(['tony', 'fkh'])).toBe('collab');
    expect(creditOf(['chaingang', 'tony'])).toBe('group');
    expect(creditOf(['chaingang'])).toBe('group');
  });
});

describe('isBandlabUrl', () => {
  it('accepts BandLab https links only', () => {
    expect(isBandlabUrl('https://www.bandlab.com/masi/abc')).toBe(true);
    expect(isBandlabUrl('https://bandlab.com/track/1')).toBe(true);
    expect(isBandlabUrl('http://www.bandlab.com/x')).toBe(false);
    expect(isBandlabUrl('https://bandlab.com.evil.io/x')).toBe(false);
    expect(isBandlabUrl('https://evilbandlab.com/x')).toBe(false);
    expect(isBandlabUrl('javascript:alert(1)')).toBe(false);
    expect(isBandlabUrl('')).toBe(false);
  });
});

describe('formatTime', () => {
  it('formats seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(NaN)).toBe('0:00');
  });
});

describe('permissions', () => {
  const masi = { id: 'm', isAdmin: true };
  const tony = { id: 't', isAdmin: false };
  const fkh = { id: 'f', isAdmin: false };
  const song = { uploadedBy: 't' };
  const privateList = { owner: 't', shared: false };
  const sharedList = { owner: 't', shared: true };

  it('songs: uploader or admin edits', () => {
    expect(canEditSong(tony, song)).toBe(true);
    expect(canEditSong(masi, song)).toBe(true);
    expect(canEditSong(fkh, song)).toBe(false);
  });

  it('private playlists stay private, even from the admin', () => {
    expect(canSeePlaylist(fkh, privateList)).toBe(false);
    expect(canSeePlaylist(masi, privateList)).toBe(false);
    expect(canManagePlaylist(masi, privateList)).toBe(false);
  });

  it('shared playlists: anyone adds, creator or admin manages', () => {
    expect(canAddToPlaylist(fkh, sharedList)).toBe(true);
    expect(canAddToPlaylist(fkh, privateList)).toBe(false);
    expect(canManagePlaylist(fkh, sharedList)).toBe(false);
    expect(canManagePlaylist(masi, sharedList)).toBe(true);
    expect(canManagePlaylist(tony, sharedList)).toBe(true);
  });

  it('items: adder, playlist owner or admin removes', () => {
    const fkhItem = { addedBy: 'f' };
    const xabaItem = { addedBy: 'x' };
    expect(canRemoveItem(fkh, sharedList, fkhItem)).toBe(true);
    expect(canRemoveItem(fkh, sharedList, xabaItem)).toBe(false);
    expect(canRemoveItem(tony, sharedList, xabaItem)).toBe(true);
    expect(canRemoveItem(masi, sharedList, xabaItem)).toBe(true);
  });
});
