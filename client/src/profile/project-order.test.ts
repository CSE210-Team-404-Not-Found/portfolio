import { describe, expect, it } from 'vitest'
import { orderProjects } from './project-order.ts'

const projects = ['3newest', '2middle', '1oldest'].map((rkey) => ({ rkey, title: rkey, summary: '' }))

describe('portfolio project order', () => {
  it('keeps the existing display order for profiles without a saved order', () => {
    expect(orderProjects(projects).map((project) => project.rkey)).toEqual(['3newest', '2middle', '1oldest'])
  })

  it('keeps selected work first, ignores stale/duplicate keys, and appends new projects', () => {
    const savedOrder = ['1oldest', 'deleted', '1oldest']
    expect(orderProjects(projects, savedOrder).map((project) => project.rkey)).toEqual(['1oldest', '2middle', '3newest'])
    const added = [{ rkey: '4added', title: 'Another project', summary: '' }, ...projects]
    expect(orderProjects(added, savedOrder).map((project) => project.rkey)).toEqual(['1oldest', '2middle', '3newest', '4added'])
    expect(projects.map((project) => project.rkey)).toEqual(['3newest', '2middle', '1oldest'])
    expect(savedOrder).toEqual(['1oldest', 'deleted', '1oldest'])
  })
})
