import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_BOOKS } from '../sampleData/books';
import { SAMPLE_TENANTS } from '../sampleData/tenants';
import { SAMPLE_USERS } from '../sampleData/users';
import {
  SAMPLE_BOOKMARKS,
  SAMPLE_EVENTS,
  SAMPLE_READING_HISTORY,
} from '../sampleData/studentActivity';
import {
  calculateProgressPercent,
  filterAndSortBooks,
  filterEvents,
  filterReadingHistory,
  filterTenants,
  filterUsers,
} from './filters';
import {
  computeDepartmentBreakdown,
  computeStudentStats,
  computeSuperAdminStats,
  computeTenantAdminStats,
} from './stats';

test('filterAndSortBooks filters by query, department, and sorts by popularity', () => {
  const results = filterAndSortBooks(SAMPLE_BOOKS, {
    search: 'algorithm',
    department: 'All',
    availability: 'All',
    tenantId: 'All',
    sortBy: 'popular',
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'book-101');

  const popular = filterAndSortBooks(SAMPLE_BOOKS, {
    search: '',
    department: 'All',
    availability: 'All',
    tenantId: 'All',
    sortBy: 'popular',
  });
  assert.ok(popular[0].readCount >= popular[1].readCount);
});

test('filterUsers scopes by tenant and role accurately', () => {
  const tenantStudents = filterUsers(SAMPLE_USERS, {
    search: '',
    role: 'STUDENT',
    status: 'All',
    tenantScopeId: 'tenant-1',
  });
  assert.ok(tenantStudents.length > 0);
  assert.ok(tenantStudents.every((u) => u.tenantId === 'tenant-1' && u.role === 'STUDENT'));
});

test('filterTenants filters by plan and status', () => {
  const activeUniv = filterTenants(SAMPLE_TENANTS, {
    search: '',
    plan: 'University',
    status: 'Active',
  });
  assert.equal(activeUniv.length, 2);
});

test('filterReadingHistory and calculateProgressPercent work accurately', () => {
  const completed = filterReadingHistory(SAMPLE_READING_HISTORY, SAMPLE_BOOKS, '', 'Completed');
  assert.equal(completed.length, 2);
  assert.equal(calculateProgressPercent(250, 500), 50);
  assert.equal(calculateProgressPercent(600, 500), 100);
  assert.equal(calculateProgressPercent(10, 0), 0);
});

test('filterEvents narrows by category', () => {
  const workshops = filterEvents(SAMPLE_EVENTS, '', 'Workshop');
  assert.equal(workshops.length, 1);
  assert.equal(workshops[0].category, 'Workshop');
});

test('dashboard statistics helpers compute consistent aggregate counts', () => {
  const superStats = computeSuperAdminStats(SAMPLE_TENANTS, SAMPLE_BOOKS, SAMPLE_USERS);
  assert.equal(superStats.totalTenants, SAMPLE_TENANTS.length);
  assert.equal(superStats.activeTenants, 3);
  assert.equal(superStats.totalCatalogBooks, SAMPLE_BOOKS.length);

  const tenantStats = computeTenantAdminStats(
    'tenant-1',
    SAMPLE_TENANTS,
    SAMPLE_BOOKS,
    SAMPLE_USERS,
    SAMPLE_EVENTS
  );
  assert.equal(tenantStats.bookCount, 5);
  assert.ok(tenantStats.activeUsers >= 3);

  const studentStats = computeStudentStats(
    SAMPLE_BOOKMARKS,
    SAMPLE_READING_HISTORY,
    SAMPLE_EVENTS
  );
  assert.equal(studentStats.bookmarksCount, 3);
  assert.equal(studentStats.completedCount, 2);

  const breakdown = computeDepartmentBreakdown(SAMPLE_BOOKS);
  assert.ok(breakdown.length > 0);
  assert.equal(breakdown.reduce((s, d) => s + d.count, 0), SAMPLE_BOOKS.length);
});
