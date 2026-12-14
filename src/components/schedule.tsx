// A classroom's lectures in three groups, so the lecture that is on this week is always at the top:
// ongoing now, coming up (soonest first) and past (newest first).
import { Fragment, type ReactNode } from 'react';

import type { Classroom, Lecture } from '@/data/types';
import { splitSchedule } from '@/logic/classroom';

import { LectureBox } from './lecture-box';
import { Label } from './ui';

type Group = 'ongoing' | 'upcoming' | 'past';

type Props = {
  classroom: Classroom;
  now: Date;
  onOpen: (lecture: Lecture, group: Group) => void;
  tags: (lecture: Lecture, group: Group) => ReactNode; // the small tags inside a lecture's box
};

const TITLES: Record<Group, string> = { ongoing: 'Ongoing lecture', upcoming: 'Coming up', past: 'Past lectures' };

export function Schedule({ classroom, now, onOpen, tags }: Props) {
  const schedule = splitSchedule(classroom.lectures, now);
  return (
    <>
      {(['ongoing', 'upcoming', 'past'] as const).map((group) =>
        schedule[group].length === 0 ? null : (
          <Fragment key={group}>
            <Label>{TITLES[group]}</Label>
            {schedule[group].map((lecture) => (
              <LectureBox key={lecture.id} classroom={classroom} lecture={lecture} onPress={() => onOpen(lecture, group)}>
                {tags(lecture, group)}
              </LectureBox>
            ))}
          </Fragment>
        ),
      )}
    </>
  );
}
