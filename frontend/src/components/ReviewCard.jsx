import { memo, useState, useRef } from 'react';

import { ThumbsUp, ThumbsDown } from 'lucide-react';

import { useNavigate } from 'react-router-dom';

import { useTranslation } from 'react-i18next';

import { useAuth } from '../context/AuthContext';

import api from '../api/axios';

const ReviewCard = ({ review }) => {

    const { isAuthenticated } = useAuth();

    const navigate = useNavigate();

    const { t } = useTranslation();

    const pendingRef = useRef(false);

    const [pending, setPending] = useState(false);

    const [error, setError] = useState('');

    const [vote, setVote] = useState({

        helpfulCount: review.helpfulCount || 0,

        notHelpfulCount: review.notHelpfulCount || 0,

        isHelpful: !!review.isHelpful,

        isNotHelpful: !!review.isNotHelpful,

    });

    // ---> Helpful / Not Helpful

    const handleVote = async (helpful) => {

        if (!isAuthenticated) {

            navigate('/login', {
                state: {
                    from: window.location.pathname,
                },
            });

            return;
        }

        if (pendingRef.current) return;

        pendingRef.current = true;

        setPending(true);

        setError('');

        const previousVote = { ...vote };

        // Clicking the active button removes the vote

        const nextVote =
            helpful === true && vote.isHelpful
                ? null
                : helpful === false && vote.isNotHelpful
                    ? null
                    : helpful;

        // ---> Optimistic update

        setVote({

            helpfulCount: Math.max(
                0,
                vote.helpfulCount -
                Number(vote.isHelpful) +
                Number(nextVote === true)
            ),

            notHelpfulCount: Math.max(
                0,
                vote.notHelpfulCount -
                Number(vote.isNotHelpful) +
                Number(nextVote === false)
            ),

            isHelpful: nextVote === true,

            isNotHelpful: nextVote === false,

        });

        try {

            // ---> Update backend

            const { data } = await api.post(
                `/reviews/${review._id}/helpful`,
                {
                    helpful: nextVote,
                },
                {
                    timeout: 10000,
                }
            );

            // ---> Synchronize with server response

            setVote((prev) => ({
                ...prev,

                helpfulCount: data.data.helpfulCount,

                notHelpfulCount: data.data.notHelpfulCount,

                isHelpful: data.data.isHelpful ?? (nextVote === true),

                isNotHelpful: data.data.isNotHelpful ?? (nextVote === false),

            }));

        } catch (err) {

            // ---> Rollback

            setVote(previousVote);

            setError(
                !err.response || err.response.status >= 500
                    ? t('reviews.voteUncertain', {
                        defaultValue:
                            'Unable to confirm your vote. Please refresh and try again.',
                    })
                    : t('reviews.voteFailed', {
                        defaultValue:
                            'Unable to update your vote. Please try again.',
                    })
            );

        } finally {

            pendingRef.current = false;

            setPending(false);

        }

    };

    return (

        <div className="border-b border-gray-200 py-6 last:border-b-0">

            <div className="flex gap-4">

                {/* User Avatar */}

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gray-900 font-semibold text-white">

                    {review.user?.name?.charAt(0)?.toUpperCase() || 'U'}

                </div>

                <div className="min-w-0 flex-1">

                    {/* User Name */}

                    <p className="font-semibold text-gray-900">

                        {review.user?.name || 'Student'}

                    </p>

                    {/* Rating and Date */}

                    <div className="mt-1 flex flex-wrap items-center gap-2">

                        <span className="tracking-wide text-amber-500">

                            {'★'.repeat(review.rating)}

                            {'☆'.repeat(5 - review.rating)}

                        </span>

                        <span className="text-xs text-gray-500">

                            {new Date(review.createdAt).toLocaleDateString()}

                        </span>

                    </div>

                    {/* Review Comment */}

                    <p className="my-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">

                        {review.comment}

                    </p>

                    {/* Voting Buttons */}

                    <div className="flex flex-wrap items-center gap-3">

                        <span className="text-xs text-gray-500">

                            {t('reviews.wasHelpful', {
                                defaultValue: 'Was this review helpful?',
                            })}

                        </span>

                        {/* Helpful Button */}

                        <button
                            type="button"
                            onClick={() => handleVote(true)}
                            disabled={pending}
                            aria-pressed={vote.isHelpful}
                            aria-label="Helpful"
                            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${vote.isHelpful
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-gray-300 bg-white text-gray-600 hover:border-indigo-600 hover:text-indigo-600'
                                }`}
                        >
                            <ThumbsUp size={16} />

                            {vote.helpfulCount}
                        </button>


                        {/* Not Helpful Button */}

                        <button
                            type="button"
                            onClick={() => handleVote(false)}
                            disabled={pending}
                            aria-pressed={vote.isNotHelpful}
                            aria-label="Not helpful"
                            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${vote.isNotHelpful
                                ? 'border-red-600 bg-red-600 text-white'
                                : 'border-gray-300 bg-white text-gray-600 hover:border-red-600 hover:text-red-600'
                                }`}
                        >
                            <ThumbsDown size={16} />

                            {vote.notHelpfulCount}
                        </button>

                    </div>

                    {error && (

                        <p role="alert" className="mt-2 text-xs text-red-600">

                            {error}

                        </p>

                    )}

                </div>

            </div>

        </div>

    );

};

export default memo(ReviewCard);