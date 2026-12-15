// A classroom's lectures in three groups, so the lecture that is on this week is always at the top:
// ongoing now, coming up (soonest first) and past (newest first).
import { Fragment, useState, type ReactNode } from 'react';

import type { Classroom, Lecture } from '@/data/types';
import { splitSchedule } from '@/logic/classroom';

import { LectureBox } from './lecture-box';
import { Button, Label } from './ui';

type Group = 'ongoing' | 'upcoming' | 'past';

// A weekly lecture makes a long list. Show the nearest few of each group, and the rest on request, so the students
// and the "add lectures" form below are not pushed far down the page.
const SHOWN = 3;

type Props = {
  classroom: Classroom;
  now: Date;
  onOpen: (lecture: Lecture, group: Group) => void;
  tags: (lecture: Lecture, group: Group) => ReactNode; // the small tags inside a lecture's box
};

const TITLES: Record<Group, string> = { ongoing: 'Ongoing lecture', upcoming: 'Coming up', past: 'Past lectures' };

export function Schedule({ classroom, now, onOpen, tags }: Props) {
  const schedule = splitSchedule(classroom.lectures, now);
  const [showAll, setShowAll] = useState<Record<Group, boolean>>({ ongoing: true, upcoming: false, past: false });
  return (
    <>
      {(['ongoing', 'upcoming', 'past'] as const).map((group) => {
        const lectures = schedule[group];
        if (lectures.length === 0) return null;
        // Only hide when at least two would be hidden ("Show 1 more" is worse than just showing it).
        const hidden = !showAll[group] && lectures.length > SHOWN + 1 ? lectures.length - SHOWN : 0;
        return (
          <Fragment key={group}>
            <Label>{TITLES[group]}</Label>
            {(hidden > 0 ? lectures.slice(0, SHOWN) : lectures).map((lecture) => (
              <LectureBox key={lecture.id} classroom={classroom} lecture={lecture} onPress={() => onOpen(lecture, group)}>
                {tags(lecture, group)}
              </LectureBox>
            ))}
            {hidden > 0 && (
              <Button variant="secondary" title={`Show ${hidden} more lectures`} onPress={() => setShowAll({ ...showAll, [group]: true })} />
            )}
          </Fragment>
        );
      })}
    </>
  );
}
