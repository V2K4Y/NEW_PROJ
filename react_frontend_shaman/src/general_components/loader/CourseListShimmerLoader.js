import { Card } from "react-bootstrap";
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './ShimmerLoaderStyle.css';

const CourseListShimmerLoader = (props) => {
    const { is_curved_header, is_test_section, is_coi_screen, show_hide_banner, is_add_more_screen2, is_bottom_nav, is_current_affairs } = props;

    return (
        <div className="parent_shimmer_style">
            {/* Header */}
            <div className={`${is_curved_header ? 'cureved_header_style' : 'without_cureved_header_style'}`}>
                {is_test_section
                    ? <div className="row">
                        <div className="col-2">
                            <Skeleton height={30} count={1} />
                        </div>
                        <div className="col-8">
                            <Skeleton height={30} count={1} />
                        </div>
                        <div className="col-2">
                            <Skeleton height={30} />
                        </div>
                    </div>
                    : <div className="row">
                        {is_current_affairs
                            ?  <div className="col-2">
                                    <Skeleton height={30} count={1} />
                                </div>
                            : null
                        }
                        <div className={`col-10 d-flex ${is_coi_screen ? '' : 'order-2'}`}>
                            <Skeleton height={30} width={150} count={1} />
                        </div>
                        {!is_current_affairs
                            ?  <div className={`col-2 ${is_coi_screen ? '' : 'order-1'}`}>
                                    <Skeleton height={30} count={1} />
                                </div>
                            : null
                        }
                    </div>
                }
            </div>
            <div style={{ padding: '0 15px'}}>
                {show_hide_banner
                    ? <Skeleton height={180} width="100%" />
                    : null
                }
                {/* cards */}
                <div className="row justify-content-evenly mt-2">
                    {[...Array(20)].map((_, i) => (
                        <div key={i} className={`col-12 ${(is_add_more_screen2 || is_test_section) ? '' : 'col-md-6 col-sm-6'}`}>
                            <Card className="mb-3" style={{borderRadius: '15px', }}>
                                <Card.Body className={is_add_more_screen2 ? 'p-2' : ''}>
                                    {(!is_test_section && !is_add_more_screen2)
                                        ? <div className="row">
                                            <div className="col-3 col-md-2 text-start d-flex align-items-center">
                                                <Skeleton height={50} width={70} />
                                            </div>
                                            <div className={`${is_current_affairs ? 'col-9' : 'col-7'} d-flex flex-column justify-content-center ${is_coi_screen ? 'text-start' : ''}`}>
                                                <Skeleton height={30} width="90%" count={is_coi_screen ? 1 : 2} style={{ marginLeft: '20px'}}/>
                                            </div>
                                            {!is_current_affairs
                                                ? <div className="col-2 col-md-1 d-flex align-items-center">
                                                        <Skeleton height={30} width={30} />
                                                    </div>
                                                : null
                                            }

                                        </div>
                                        : <div className="row">
                                            <div className="col-10 d-flex">
                                                {is_test_section
                                                    ? <Skeleton width={230} height={25} count={2} />
                                                    : <Skeleton width={160} height={30} />
                                                }
                                            </div>
                                            <div className="col-2 d-flex align-items-center justify-content-end">
                                            {is_test_section
                                                    ? <Skeleton width={60} height={30} borderRadius={15} />
                                                    : <Skeleton width={20} height={30} />
                                                }
                                            </div>
                                        </div>
                                    }
                                </Card.Body>
                            </Card>
                        </div>
                    ))}
                    {(is_add_more_screen2 || is_coi_screen)
                        ? <div className="select_all_course_btn pb-3">
                            <Skeleton height={40} width="330px" borderRadius={15} />
                        </div>
                        : null
                    }
                </div>
            </div>
            {/* Bottom nav */}
            {is_bottom_nav
                ? <div className="footer_shimmer_animation bottom_nav">
                    <div className="row">
                        <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                        <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                        <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                    </div>
                </div>
                : null
            }
        </div>
    )
}

export default CourseListShimmerLoader