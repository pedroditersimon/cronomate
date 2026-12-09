import { useMemo, useState } from "react";
import { TimeUnit } from "src/shared/types/TimeUnit";
import { Session } from "src/features/session/types/Session";
import { untrackedActivityMock } from "src/features/activity/mocks/untrackedActivityMock";
import timeTrackService from "src/features/time-track/services/timeTrackService";
import SessionTableModalPresenter from "src/features/session-table-modal/components/SessionTableModalPresenter";
import { SessionTableColumn, SessionTableModalRow } from "src/features/session-table-modal/types/SessionTableModal";
import { copyTable } from "src/features/session-table-modal/utils/copyTable";
import activityService from "src/features/activity/services/activityService";
import { getSessionTableRows } from "src/features/session-table-modal/hooks/useSessionTableRows";

interface Props {
    id?: string;
    session?: Session;
    sessions?: Session[];
}

export default function SessionTableModal({ id, session, sessions }: Props) {
    const [groupActivities, setGroupActivities] = useState(false);
    const sessionData = useMemo(() => {
        const selected = sessions ?? (session ? [session] : []);
        return [...selected].sort((a, b) => a.createdTimestamp - b.createdTimestamp).map(item => ({
            session: item,
            untrackedActivity: {
                ...untrackedActivityMock,
                tracks: timeTrackService.getUntrackedPeriods(item.activities.flatMap(activity => activity.tracks))
            }
        }));
    }, [session, sessions]);
    const [elapsedTimeUnit, setElapsedTimeUnit] = useState<TimeUnit>(TimeUnit.HOUR);
    const [tableCopiedEffect, setTableCopiedEffect] = useState(false);

    const [activeColumnIds, setActiveColumnIds] = useState<string[]>([
        "date", "project", "title", "description", "elapsedTime"
    ]);
    const [columns, setColumns] = useState<SessionTableColumn[]>([
        { id: "date", label: "Fecha" },
        { id: "project", label: "Proyecto" },
        { id: "title", label: "Titulo" },
        { id: "description", label: "Descripción" },
        { id: "elapsedTime", label: "Tiempo" }
    ]);
    const [customValues, setCustomValues] = useState<Record<string, Record<string, string>>>({});

    // Untracked Activity
    const [includeUnrecordedActivity, setIncludeUnrecordedActivity] = useState(true);
    const hasUntrackedActivity = sessionData.some(item => item.untrackedActivity.tracks.length > 0);

    // Pauses Activity
    const [includePausesActivity, setIncludePausesActivity] = useState(false);
    const hasPausesActivity = sessionData.some(item => item.session.activities.some(activityService.isPauseActivity));
    const [splitDaily, setSplitDaily] = useState(false);

    const rows = useMemo(() => {
        const individualRows = sessionData.flatMap(item => getSessionTableRows({
            ...item, includeUnrecordedActivity, includePausesActivity, elapsedTimeUnit, splitDaily
        }).map(row => ({ ...row, key: JSON.stringify([item.session.id, row.key]) })));
        if (!groupActivities) return individualRows;

        const grouped = new Map<string, SessionTableModalRow>();
        for (const row of individualRows) {
            const key = JSON.stringify([row.title, row.project]);
            const existing = grouped.get(key);
            if (!existing) {
                grouped.set(key, { ...row, key: `group:${key}` });
                continue;
            }
            existing.elapsedTime += row.elapsedTime;
            if (!existing.date.split(", ").includes(row.date)) existing.date += `, ${row.date}`;
            if (row.description && !existing.description.split(" · ").includes(row.description)) {
                existing.description = [existing.description, row.description].filter(Boolean).join(" · ");
            }
        }
        return [...grouped.values()].map(row => ({
            ...row, elapsedTime: Number(row.elapsedTime.toFixed(10))
        }));
    }, [sessionData, includeUnrecordedActivity, includePausesActivity, elapsedTimeUnit, splitDaily, groupActivities]);
    const hasDailyActivity = rows.some(row => row.title.toLowerCase().includes("daily"));

    const handleCopyTable = () => {
        setTableCopiedEffect(true);
        setTimeout(() => setTableCopiedEffect(false), 3000);
        copyTable({
            rows,
            columns: columns.filter(column => column.isCustom || activeColumnIds.includes(column.id)),
            customValues
        });
    };

    const disableCopyBtn = rows.length === 0;

    return (
        <SessionTableModalPresenter
            id={id}
            rows={rows}
            groupActivities={sessions ? groupActivities : undefined}
            setGroupActivities={setGroupActivities}
            elapsedTimeUnit={elapsedTimeUnit}
            setElapsedTimeUnit={setElapsedTimeUnit}
            disableCopyBtn={disableCopyBtn}
            tableCopiedEffect={tableCopiedEffect}
            handleCopyTable={handleCopyTable}
            activeColumnIds={activeColumnIds}
            setActiveColumnIds={setActiveColumnIds}
            columns={columns}
            setColumns={setColumns}
            customValues={customValues}
            setCustomValues={setCustomValues}
            includeUnrecordedActivity={includeUnrecordedActivity}
            setIncludeUnrecordedActivity={setIncludeUnrecordedActivity}
            hasUntrackedActivity={hasUntrackedActivity}
            includePausesActivity={includePausesActivity}
            setIncludePausesActivity={setIncludePausesActivity}
            hasPausesActivity={hasPausesActivity}
            splitDaily={splitDaily}
            setSplitDaily={setSplitDaily}
            hasDailyActivity={hasDailyActivity}
        />
    );
}
