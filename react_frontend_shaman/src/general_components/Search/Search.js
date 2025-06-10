import { Component } from 'react';
import styles from "./Search.module.css";
import search_empty_icon from '../../search_exams/blank_search_exam.svg'
import { withTranslation } from "react-i18next";

class Search extends Component {
    constructor(props) {
        super(props);
        this.state = {
            search_term: '',
            debounced_term: '',
            is_search_data_empty: false
        };
        this.debounce_timer = null;
    }

    componentDidUpdate(prev_props, prev_state) {
        // Reset search input when the "grouped by subject" toggle changes
        if (prev_props.grouped_by_subject !== this.props.grouped_by_subject) {
            this.setState({
                search_term: '',
                debounced_term: '',
            });
        }
        // Reset is_search_data_empty state when the tab switch upcomming and past class because in case it is set then show keybaord not found on empty data.
        if (prev_props.live_class_active_tab !== this.props.live_class_active_tab) {
            this.setState({ is_search_data_empty: false });
        }
        // Debounce: wait 100ms after last keystroke to update debounced_term
        if (prev_state.search_term !== this.state.search_term) {
            clearTimeout(this.debounce_timer);
            this.debounce_timer = setTimeout(() => {
                this.setState({ debounced_term: this.state.search_term });
            }, 100);
        }
        // Filter data when debounced_term updates
        if (prev_state.debounced_term !== this.state.debounced_term) {
            this.filterData();
        }
    }

    componentWillUnmount() {
        clearTimeout(this.debounce_timer);
    }

    filterData = () => {
        const { data_to_be_filtered, is_folder_screen, setFilteredData, index_to_be_filtered_on = 1, grouped_by_subject = false } = this.props;
        const { debounced_term } = this.state;

        if (!data_to_be_filtered) return;

        // If is_folder_screen variable true, the request is coming from parent folder screeen else it is coming from LiveClassCourseScreen, CourseScreen
        // For video course and ebook, filtering is done on index 1(index_to_be_filtered_on) and for live class, filtering is done on index 2(index_to_be_filtered_on) using index_to_be_filtered_on.
        const filtered_data = data_to_be_filtered.filter(data => {
            let value_to_search;
            if (is_folder_screen) {
                value_to_search = data["folder_ds"]?.[1];
            } else if (grouped_by_subject) {
                value_to_search = data?.[1]?.[0];
            } else {
                value_to_search = data?.[index_to_be_filtered_on];
            }
            return value_to_search?.toLowerCase().includes(debounced_term.toLowerCase());
        });
        // Update state to indicate whether the search returned any results
        this.setState({ is_search_data_empty: filtered_data.length === 0 });
        setFilteredData(filtered_data);
    };

    render() {
        return (
            <div className='container d-flex flex-column'>
                <div className='row justify-content-end'>
                    <div className='col-12 col-sm-5 col-md-4'>
                        <div className={styles.search_container}>
                            <div className={styles.search_icon}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24"><g transform="rotate(-90 12 12)"><path fill="rgb(167, 18, 18)" d="M11 2a9 9 0 1 1-5.898 15.854l-3.478 3.479a1 1 0 0 1-1.414-1.415l3.479-3.478A9 9 0 0 1 11 2Zm0 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"/></g></svg>
                            </div>
                            <input
                                type="text"
                                placeholder={this.props.search_placeholder}
                                className={styles.search_input}
                                value={this.state.search_term}
                                onChange={(e) => this.setState({ search_term: e.target.value })}
                            />
                        </div>
                    </div>
                </div>
                {this.state.is_search_data_empty 
                    ? <div className='d-flex justify-content-center flex-grow-1 align-items-center'>
                        <div className='d-flex flex-column'>
                            <img src={search_empty_icon} style={{ height: '10em'}} alt="search_exam" />
                            <div className='text-center' style={{fontSize: '0.8em', fontWeight: '500', marginTop: '15px' }}>{this.props.t('courses.search_not_found.no_match_found')}</div>
                        </div>
                    </div>
                    : null
                }
            </div>
        );
    }
}

export default withTranslation()(Search);